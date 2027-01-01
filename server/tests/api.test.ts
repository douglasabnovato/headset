/*
 * api.test.ts · Testes de integração da API: autenticação, permissões,
 * CRUD de produtos, cotação, pedido transacional com estoque, histórico,
 * relatórios, cache e fila.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { criarApp } from "../src/app.js";
import { criarDb, type DB } from "../src/db/client.js";
import { popular } from "../src/db/seed.js";
import { products, orders, users } from "../src/db/schema.js";
import { config } from "../src/config.js";
import { lerReais } from "../src/lib/money.js";
import { eq, count } from "drizzle-orm";

let ctx: ReturnType<typeof criarApp>;
const CARTAO = "4111 1111 1111 1111";

/* Cria um agente com sessão (cookie) já autenticada. */
async function logar(email: string, senha: string) {
  const agente = request.agent(ctx.app);
  const r = await agente.post("/api/auth/login").send({ email, password: senha });
  expect(r.status).toBe(200);
  return agente;
}

/* Monta um corpo de pedido válido para os itens informados. */
function pedido(items: { productId: number; quantity: number }[]) {
  return {
    items,
    customer: { name: "Maria Souza", email: "maria@exemplo.com", phone: "(32) 90000-0000" },
    address: { cep: "36010-000", street: "Rua Halfeld", number: "100", district: "Centro", city: "Juiz de Fora", state: "MG" },
    payment: { cardNumber: CARTAO, holder: "MARIA SOUZA", expiry: "12/30", cvv: "123" },
  };
}

beforeEach(async () => {
  const db = criarDb(":memory:");
  await popular(db, { pedidos: 10 });
  ctx = criarApp({ db, limitarAcesso: false });
});

describe("autenticação", () => {
  it("valida o cadastro e cria a sessão em cookie httpOnly", async () => {
    const ruim = await request(ctx.app).post("/api/auth/register").send({ name: "Jo", email: "x", password: "123" });
    expect(ruim.status).toBe(422);
    expect(ruim.body.details.map((d: any) => d.campo)).toEqual(expect.arrayContaining(["name", "email", "password"]));
    const ok = await request(ctx.app).post("/api/auth/register").send({ name: "João Silva", email: "joao@exemplo.com", password: "senha1234" });
    expect(ok.status).toBe(201);
    expect(ok.headers["set-cookie"][0]).toMatch(/HttpOnly/);
    const dup = await request(ctx.app).post("/api/auth/register").send({ name: "João Silva", email: "joao@exemplo.com", password: "senha1234" });
    expect(dup.status).toBe(409);
  });

  it("aceita 10 tentativas de login e recusa a 11ª, mesmo com a senha certa (#80)", async () => {
    const { app } = criarApp({ db: ctx.db });
    const entrar = (password: string) => request(app).post("/api/auth/login").send({ email: "admin@headset.dev", password });
    for (let i = 1; i <= 10; i += 1) expect((await entrar("errada123")).status, `tentativa ${i}`).toBe(401);
    const r = await entrar("Admin@123");
    expect([r.status, r.body.error]).toEqual([429, "Muitas tentativas. Aguarde alguns minutos."]);
  });

  it("aceita 10 tentativas de cadastro, entre novas, repetidas e inválidas, e recusa a 11ª, sem travar o login (#87)", async () => {
    const { app } = criarApp({ db: ctx.db });
    const cadastrar = (email: string) => request(app).post("/api/auth/register").send({ name: "Cliente de Teste", email, password: "senha1234" });
    const contas = () => ctx.db.select({ n: count() }).from(users).get()!.n;
    for (let i = 1; i <= 4; i += 1) expect((await cadastrar(`cliente${i}@empresa.test`)).status, `conta ${i}`).toBe(201);
    for (let i = 1; i <= 4; i += 1) expect((await cadastrar(`cliente${i}@empresa.test`)).status, `repetida ${i}`).toBe(409);
    for (let i = 1; i <= 2; i += 1) expect((await cadastrar("x")).status, `inválida ${i}`).toBe(422);
    const antes = contas();
    /* Acima do limite, a resposta é a mesma para e-mail novo e para e-mail com conta */
    for (const email of ["novo@empresa.test", "cliente1@empresa.test"]) {
      const r = await cadastrar(email);
      expect([r.status, r.body]).toEqual([429, { error: "Muitas tentativas. Aguarde alguns minutos." }]);
      expect(r.headers["set-cookie"]).toBeUndefined();
    }
    expect(contas()).toBe(antes);
    expect((await request(app).post("/api/auth/login").send({ email: "admin@headset.dev", password: "Admin@123" })).status).toBe(200);
  });

  it("com limitarAcesso desligado, a 11ª tentativa passa nas duas rotas (#87)", async () => {
    const tentar = (rota: string) => request(ctx.app).post(`/api/auth/${rota}`).send({});
    for (const rota of ["register", "login"]) for (let i = 1; i <= 11; i += 1) expect((await tentar(rota)).status, `${rota} ${i}`).toBe(422);
  });

  it("com o limite de login gasto, Criar conta continua livre (#87)", async () => {
    const { app } = criarApp({ db: ctx.db });
    const entrar = () => request(app).post("/api/auth/login").send({ email: "admin@headset.dev", password: "errada123" });
    for (let i = 1; i <= 10; i += 1) await entrar();
    expect((await entrar()).status).toBe(429);
    expect((await request(app).post("/api/auth/register").send({ name: "Cliente de Teste", email: "novo@empresa.test", password: "senha1234" })).status).toBe(201);
  });

  it("recusa senha errada e protege /me", async () => {
    expect((await request(ctx.app).post("/api/auth/login").send({ email: "admin@headset.dev", password: "errada" })).status).toBe(401);
    expect((await request(ctx.app).get("/api/auth/me")).body.user).toBeNull();
    const a = await logar("admin@headset.dev", "Admin@123");
    expect((await a.get("/api/auth/me")).body.user.role).toBe("admin");
    await a.post("/api/auth/logout");
    expect((await a.get("/api/auth/me")).body.user).toBeNull();
  });
});

describe("sessão depois de o banco reiniciar", () => {
  it("descarta o cookie quando a conta não existe mais ou o número passou a ser de outra pessoa", async () => {
    const agente = request.agent(ctx.app);
    const conta = await agente.post("/api/auth/register").send({ name: "Ana Lima", email: "ana@exemplo.com", password: "senha1234" });
    const id = conta.body.user.id;
    expect((await agente.get("/api/orders")).status).toBe(200);
    ctx.db.update(users).set({ name: "Outra Pessoa", email: "outra@exemplo.com" }).where(eq(users.id, id)).run();
    expect((await agente.get("/api/auth/me")).body.user).toBeNull();
    expect((await agente.get("/api/orders")).status).toBe(401);
    ctx.db.delete(users).where(eq(users.id, id)).run();
    expect((await agente.get("/api/auth/me")).body.user).toBeNull();
  });
});

describe("produtos", () => {
  it("lê o preço com vírgula, com ponto decimal e com ponto de milhar", () => {
    expect(["199,90", "199.90", "1.299,00", "1.299", "249"].map(lerReais)).toEqual([199.9, 199.9, 1299, 1299, 249]);
    expect(lerReais("abc")).toBeNaN();
  });

  it("busca por tipo e sem depender de acento", async () => {
    const buscar = async (q: string) => (await request(ctx.app).get("/api/products").query({ q })).body;
    const porTipo = await buscar("on-ear");
    expect(porTipo.total).toBeGreaterThan(0);
    expect(porTipo.items.every((p: any) => p.type === "on-ear" || /on.ear/i.test(p.description))).toBe(true);
    expect((await buscar("On ear")).total).toBe(porTipo.total);
    expect((await buscar("lilas")).total).toBeGreaterThan(0);
    expect((await buscar("lilas")).total).toBe((await buscar("Lilás")).total);
    expect((await buscar("%")).total).toBe(0);
    expect((await buscar("palavra-que-nao-existe")).total).toBe(0);
  });

  it("lista com filtros, paginação e cache", async () => {
    const r = await request(ctx.app).get("/api/products?type=in-ear");
    expect(r.status).toBe(200);
    expect(r.body.items.every((p: any) => p.type === "in-ear")).toBe(true);
    await request(ctx.app).get("/api/products?type=in-ear");
    expect(ctx.cache.acertos).toBeGreaterThan(0);
    const pagina = await request(ctx.app).get("/api/products?page=2");
    expect(pagina.body.page).toBe(2);
    expect((await request(ctx.app).get("/api/products?type=violao")).status).toBe(422);
  });

  it("só admin cria, edita e exclui", async () => {
    const novo = { name: "Teste Fone", description: "Descrição com mais de dez letras.", price: "199,90", type: "in-ear", connection: "cabo", color: "Azul", stock: 5, imageUrl: "/produtos/x.svg" };
    expect((await request(ctx.app).post("/api/products").send(novo)).status).toBe(401);
    const cliente = await logar("cliente@headset.dev", "Cliente@123");
    expect((await cliente.post("/api/products").send(novo)).status).toBe(403);
    const admin = await logar("admin@headset.dev", "Admin@123");
    const erro = await admin.post("/api/products").send({ ...novo, price: "-1", imageUrl: "" });
    expect(erro.status).toBe(422);
    const criado = await admin.post("/api/products").send(novo);
    expect(criado.status).toBe(201);
    expect(criado.body.product.priceCents).toBe(19990);
    expect(criado.body.product.slug).toBe("teste-fone");
    const editado = await admin.put(`/api/products/${criado.body.product.id}`).send({ ...novo, price: 249 });
    expect(editado.body.product.priceCents).toBe(24900);
    expect((await admin.delete(`/api/products/${criado.body.product.id}`)).status).toBe(204);
  });

  it("inativa em vez de excluir produto já vendido e recusa upload inválido", async () => {
    const admin = await logar("admin@headset.dev", "Admin@123");
    const vendido = ctx.db.select().from(orders).get()!;
    const item = ctx.db.query.orderItems.findFirst({ where: (t, { eq }) => eq(t.orderId, vendido.id) }).sync()!;
    const r = await admin.delete(`/api/products/${item.productId}`);
    expect(r.body.inactivated).toBe(true);
    const upload = await admin.post("/api/products").field("name", "Com arquivo").field("description", "Descrição válida aqui.").field("price", "10").field("type", "gamer").field("connection", "cabo").field("color", "Preto").field("stock", "1").attach("image", Buffer.from("texto"), { filename: "a.txt", contentType: "text/plain" });
    expect(upload.status).toBe(422);
  });
});

describe("demonstração pública", () => {
  afterEach(() => {
    config.demo = false;
  });

  it("não guarda o endereço, o e-mail nem o telefone de quem compra", async () => {
    config.demo = true;
    const p = ctx.db.select().from(products).where(eq(products.slug, "aura-studio-grafite")).get()!;
    ctx.db.update(products).set({ stock: 3 }).where(eq(products.id, p.id)).run();
    const cliente = await logar("cliente@headset.dev", "Cliente@123");
    const r = await cliente.post("/api/orders").send(pedido([{ productId: p.id, quantity: 1 }]));
    expect(r.status).toBe(201);
    expect(r.body.order).toMatchObject({ customerName: "Maria", city: "Juiz de Fora", state: "MG", cep: "36010000" });
    const gravado = JSON.stringify(ctx.db.select().from(orders).where(eq(orders.id, r.body.order.id)).get());
    for (const dado of ["Souza", "maria@exemplo.com", "32900000000", "Halfeld"]) expect(gravado).not.toContain(dado);
    const admin = await logar("admin@headset.dev", "Admin@123");
    const clientes = await admin.get("/api/reports/top-customers");
    expect(clientes.body.rows.every((c: any) => !c.name.includes(" ") && c.email === "oculto@demonstracao.invalid")).toBe(true);
  });
});

describe("corpo inválido", () => {
  it("responde 400 a um JSON malformado", async () => {
    const r = await request(ctx.app).post("/api/auth/login").set("Content-Type", "application/json").send('{"email":');
    expect(r.status).toBe(400);
  });
});

describe("pedidos", () => {
  it("cota o carrinho com o preço do servidor", async () => {
    const p = ctx.db.select().from(products).where(eq(products.slug, "aura-studio-grafite")).get()!;
    const r = await request(ctx.app).post("/api/cart/quote").send({ items: [{ productId: p.id, quantity: 2, priceCents: 1 }] });
    expect(r.body.subtotalCents).toBe(p.priceCents * 2);
  });

  it("cria pedido em transação, baixa estoque e enfileira o e-mail", async () => {
    const p = ctx.db.select().from(products).where(eq(products.slug, "aura-studio-grafite")).get()!;
    ctx.db.update(products).set({ stock: 3 }).where(eq(products.id, p.id)).run();
    expect((await request(ctx.app).post("/api/orders").send(pedido([{ productId: p.id, quantity: 1 }]))).status).toBe(401);
    const cliente = await logar("cliente@headset.dev", "Cliente@123");
    const cartaoRuim = await cliente.post("/api/orders").send({ ...pedido([{ productId: p.id, quantity: 1 }]), payment: { cardNumber: "4111 1111 1111 1112", holder: "M S", expiry: "01/20", cvv: "1" } });
    expect(cartaoRuim.status).toBe(422);
    expect(cartaoRuim.body.details.map((d: any) => d.campo)).toEqual(expect.arrayContaining(["payment.cardNumber", "payment.expiry", "payment.cvv"]));
    const ok = await cliente.post("/api/orders").send(pedido([{ productId: p.id, quantity: 2 }]));
    expect(ok.status).toBe(201);
    expect(ok.body.order.cardLast4).toBe("1111");
    expect(ok.body.order.items[0].unitPriceCents).toBe(p.priceCents);
    /* "Comprar de novo" precisa da cor e do estoque de agora */
    expect(ok.body.order.items[0].product).toMatchObject({ color: p.color, stock: 1 });
    expect(ctx.db.select().from(products).where(eq(products.id, p.id)).get()!.stock).toBe(1);
    await ctx.fila.drenar();
    expect(ctx.fila.processadas).toContain("email-confirmacao");
  });

  it("não grava nada quando falta estoque em um dos itens", async () => {
    const [a, b] = ctx.db.select().from(products).limit(2).all();
    ctx.db.update(products).set({ stock: 5 }).where(eq(products.id, a.id)).run();
    ctx.db.update(products).set({ stock: 1 }).where(eq(products.id, b.id)).run();
    const antes = ctx.db.select({ n: count() }).from(orders).get()!.n;
    const cliente = await logar("cliente@headset.dev", "Cliente@123");
    const r = await cliente.post("/api/orders").send(pedido([{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 3 }]));
    expect(r.status).toBe(409);
    expect(ctx.db.select({ n: count() }).from(orders).get()!.n).toBe(antes);
    expect(ctx.db.select().from(products).where(eq(products.id, a.id)).get()!.stock).toBe(5);
  });

  it("histórico mostra só os pedidos do próprio cliente", async () => {
    const cliente = await logar("cliente@headset.dev", "Cliente@123");
    const lista = await cliente.get("/api/orders");
    expect(lista.body.orders.length).toBeGreaterThan(0);
    const me = (await cliente.get("/api/auth/me")).body.user;
    expect(lista.body.orders.every((o: any) => o.userId === me.id)).toBe(true);
    const outro = ctx.db.select().from(orders).all().find((o) => o.userId !== me.id)!;
    expect((await cliente.get(`/api/orders/${outro.id}`)).status).toBe(404);
  });
});

describe("relatórios", () => {
  it("são restritos ao admin e ordenados por volume", async () => {
    const cliente = await logar("cliente@headset.dev", "Cliente@123");
    expect((await cliente.get("/api/reports/top-customers")).status).toBe(403);
    const admin = await logar("admin@headset.dev", "Admin@123");
    const estados = (await admin.get("/api/reports/sales-by-state")).body.rows;
    expect(estados[0].totalCents).toBeGreaterThanOrEqual(estados.at(-1).totalCents);
    const top = (await admin.get("/api/reports/top-customers")).body.rows;
    expect(top.length).toBeLessThanOrEqual(5);
  });
});

describe("saúde", () => {
  it("consulta o banco e responde com o número de produtos", async () => {
    const r = await request(ctx.app).get("/api/health");
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, banco: "ok" });
    expect(r.body.produtos).toBeGreaterThan(0);
  });

  it("responde 503 quando o banco não responde", async () => {
    const bancoFora = { select: () => { throw new Error("sem conexão"); } } as unknown as DB;
    const r = await request(criarApp({ db: bancoFora, limitarAcesso: false }).app).get("/api/health");
    expect(r.status).toBe(503);
    expect(r.body).toMatchObject({ ok: false, banco: "fora" });
  });
});

/* Medição de uso (D5): a CSP libera só o script e o envio do GoatCounter. */
describe("CSP da medição", () => {
  it("libera o script e o envio do GoatCounter", async () => {
    const csp = (await request(ctx.app).get("/api/health")).headers["content-security-policy"];
    expect(csp).toMatch(/script-src[^;]*https:\/\/gc\.zgo\.at/);
    expect(csp).toMatch(/connect-src[^;]*https:\/\/douglasabnovato\.goatcounter\.com/);
  });
});
/* Letra da loja (#103): a fonte vem da própria loja, então a CSP não abre estilo nem fonte para endereço de fora. */
describe("CSP da letra", () => {
  it("não libera estilo nem fonte de fora", async () => {
    const csp: string = (await request(ctx.app).get("/api/health")).headers["content-security-policy"];
    const regras = Object.fromEntries(csp.split(";").map((r) => [r.split(" ")[0], r.split(" ").slice(1).join(" ")]));
    expect(regras["style-src"]).toBe("'self' 'unsafe-inline'");
    expect(regras["font-src"]).toBe("'self' data:");
  });
});
/* fim de api.test.ts */
