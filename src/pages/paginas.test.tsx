/*
 * paginas.test.tsx · Carrinho sem cotação, lista de desejos com preço novo, "Comprar de novo", pedido que não carrega, checkout com a sessão vencida e foco no erro do login.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Protegida } from "../components/ui";
import { AuthProvider } from "../context/AuthContext";
import { CartProvider } from "../context/CartContext";
import { ToastProvider } from "../context/ToastContext";
import AdminProdutos from "./admin/Produtos";
import Carrinho from "./Carrinho";
import Checkout from "./Checkout";
import Desejos from "./Desejos";
import Entrar from "./Entrar";
import Home from "./Home";
import { PedidoDetalhe, Pedidos } from "./Pedidos";

const cep = vi.hoisted(() => vi.fn());
vi.mock("cep-promise", () => ({ default: cep }));

const kitty = { id: 1, name: "Headset Kitty", slug: "kitty", imageUrl: "/k.svg", priceCents: 29900, stock: 5, color: "Rosa" };
const usuario = { id: 7, name: "Ana Lima", email: "ana@exemplo.com", role: "customer" };
const linha = (mudancas = {}) => ({ productId: 1, quantity: 1, totalCents: 29900, problema: null, product: { ...kitty, active: true, ...mudancas } });
const cotacao = (mudancas = {}) => ({ linhas: [linha(mudancas)], subtotalCents: 29900, shippingCents: 0, totalCents: 29900 });
const json = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
let rotas: Record<string, () => Response>;

/* Monta a página com os provedores, numa rota */
function montar(caminho: string, pagina: ReactNode, outras: ReactNode = null) {
  return render(
    <MemoryRouter initialEntries={[caminho.replace(":id", "1")]}>
      <ToastProvider><AuthProvider><CartProvider>
        <Routes><Route path={caminho} element={pagina} />{outras}</Routes>
      </CartProvider></AuthProvider></ToastProvider>
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  rotas = { "/api/auth/me": () => json({ user: usuario }) };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    if (!rotas[url]) throw new Error("sem rede");
    return rotas[url]();
  }));
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("carrinho", () => {
  it("sem cotação, avisa, trava a compra e recupera em Tentar de novo", async () => {
    localStorage.setItem("headset:carrinho", JSON.stringify([{ produto: kitty, quantidade: 1 }]));
    montar("/carrinho", <Carrinho />);
    const tentar = await screen.findByRole("button", { name: "Tentar de novo" });
    const finalizar = screen.getByRole("button", { name: "Finalizar compra" }) as HTMLButtonElement;
    expect(finalizar.disabled).toBe(true);
    rotas["/api/cart/quote"] = () => json(cotacao());
    fireEvent.click(tentar);
    await waitFor(() => expect(finalizar.disabled).toBe(false));
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });
});

/* As outras telas com o mesmo botão (#84). A lista e o pedido têm o teste deles, mais abaixo (#78) */
describe("Tentar de novo", () => {
  /* O jsdom não tem o close do <dialog>, que a tela do admin chama ao abrir */
  beforeEach(() => { HTMLDialogElement.prototype.close ??= () => {}; });
  const pagina = { items: [{ ...kitty, type: "gamer", active: true }], total: 1, page: 1, perPage: 12, pages: 1 };
  it.each([
    ["no catálogo", "/", "/api/products", () => <Home />, () => json(pagina), "Headphones"],
    ["no admin", "/admin/produtos", "/api/products?all=1&sort=novidades&page=1", () => <AdminProdutos />, () => json(pagina), "Produtos"],
    ["no carrinho", "/carrinho", "/api/cart/quote", () => <Carrinho />, () => json(cotacao()), "Carrinho"],
    ["na compra", "/checkout", "/api/cart/quote", () => <Checkout />, () => json(cotacao()), "Finalizar compra"],
  ])("%s, o botão espera na tela com o foco, que vai ao título no sucesso (#84)", async (_caso, caminho, rota, tela, resposta, titulo) => {
    localStorage.setItem("headset:carrinho", JSON.stringify([{ produto: kitty, quantidade: 1 }]));
    montar(caminho, tela());
    const botao = await screen.findByRole("button", { name: "Tentar de novo" });
    const buscas = () => vi.mocked(fetch).mock.calls.filter(([url]) => url === rota).length;
    botao.focus();
    const antes = buscas();
    fireEvent.click(botao);
    expect(screen.getByRole("button", { name: "Carregando…" })).toBe(botao);
    expect([document.activeElement, botao.getAttribute("aria-disabled")]).toEqual([botao, "true"]);
    fireEvent.click(botao);
    /* Falhou de novo: o mesmo botão, com o foco, e um pedido só */
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBe(botao);
    expect([document.activeElement, buscas()]).toEqual([botao, antes + 1]);

    rotas[rota] = resposta;
    fireEvent.click(botao);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { name: titulo })));
    expect(screen.queryByRole("button", { name: /Tentar de novo|Carregando/ })).toBeNull();
  });

  it("no admin, a lista anterior sai da tela quando a busca falha, e a nova entra no lugar (#89)", async () => {
    const lista = "/api/products?all=1&sort=novidades&page=1";
    rotas[lista] = () => json({ ...pagina, pages: 2 });
    montar("/admin/produtos", <AdminProdutos />);
    await screen.findByText("Headset Kitty");
    const buscar = (texto: string) => {
      fireEvent.change(screen.getByLabelText("Buscar produto"), { target: { value: texto } });
      fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    };
    buscar("azul");
    const botao = await screen.findByRole("button", { name: "Tentar de novo" });
    const semLista = () => expect([screen.queryByRole("table"), screen.queryByRole("navigation", { name: "Páginas" })]).toEqual([null, null]);
    semLista();
    /* Durante a nova tentativa, também não */
    rotas[`${lista}&q=azul`] = () => json({ ...pagina, items: [{ ...pagina.items[0], name: "Headset Azul" }] });
    fireEvent.click(botao);
    expect(screen.getByRole("button", { name: "Carregando…" })).toBe(botao);
    semLista();
    await screen.findByText("Headset Azul");
    expect(screen.queryByText("Headset Kitty")).toBeNull();

    /* Sem resultado e depois com erro: o "Nenhum produto" também sai */
    rotas[`${lista}&q=nada`] = () => json({ ...pagina, items: [], total: 0 });
    buscar("nada");
    await screen.findByText("Nenhum produto encontrado");
    buscar("verde");
    await screen.findByRole("button", { name: "Tentar de novo" });
    expect(screen.queryByText("Nenhum produto encontrado")).toBeNull();
  });

  it("trocar de pedido durante a tentativa não mostra a falha do primeiro no segundo (#84)", async () => {
    montar("/pedidos/:id", <><Link to="/pedidos/2">outro</Link><PedidoDetalhe /></>);
    await screen.findByRole("heading", { name: "Não foi possível carregar o pedido" });
    const nunca = () => new Promise(() => {}) as unknown as Response;
    rotas["/api/orders/1"] = nunca;
    rotas["/api/orders/2"] = nunca;
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(screen.getByRole("button", { name: "Carregando…" })).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "outro" }));
    await waitFor(() => expect(screen.getByText("Carregando pedido…")).toBeTruthy());
    expect(screen.queryByText("Não foi possível carregar o pedido")).toBeNull();
  });
});

describe("desejos", () => {
  it("troca o preço e o estoque guardados pelos de agora", async () => {
    localStorage.setItem("headset:desejos", JSON.stringify([{ ...kitty, stock: 0 }]));
    rotas["/api/cart/quote"] = () => json(cotacao({ priceCents: 25900, stock: 4 }));
    montar("/desejos", <Desejos />);
    expect(screen.getByRole("button", { name: "Esgotado" })).toBeTruthy();
    expect(((await screen.findByRole("button", { name: "Mover para o carrinho" })) as HTMLButtonElement).disabled).toBe(false);
    expect(screen.getByText(/259,00/)).toBeTruthy();
  });
});

describe("comprar de novo", () => {
  const pedido = (stock: number) => ({ id: 3, status: "entregue", createdAt: "2026-12-01 10:00:00", totalCents: 29900, items: [{ id: 1, productId: 1, name: kitty.name, quantity: 1, unitPriceCents: 29900, totalCents: 29900, product: { slug: "kitty", imageUrl: "/k.svg", active: true, color: "Rosa", stock } }] });
  const guardado = () => JSON.parse(localStorage.getItem("headset:carrinho") ?? "[]");

  it("leva a cor junto", async () => {
    rotas["/api/orders"] = () => json({ orders: [pedido(5)] });
    montar("/pedidos", <Pedidos />, <Route path="/carrinho" element={<p>carrinho</p>} />);
    fireEvent.click(await screen.findByRole("button", { name: "Comprar de novo" }));
    await screen.findByText("carrinho");
    expect(guardado()[0].produto.color).toBe("Rosa");
  });

  it("não põe no carrinho o que está esgotado", async () => {
    rotas["/api/orders"] = () => json({ orders: [pedido(0)] });
    montar("/pedidos", <Pedidos />);
    fireEvent.click(await screen.findByRole("button", { name: "Comprar de novo" }));
    expect(await screen.findByText("Os itens deste pedido estão esgotados no momento.")).toBeTruthy();
    expect(guardado()).toEqual([]);
  });
});

describe("pedido que não carrega (#75)", () => {
  const pedido = { id: 1, status: "pago", createdAt: "2026-12-01 10:00:00", subtotalCents: 29900, shippingCents: 0, totalCents: 29900, customerName: "Ana Lima", cep: "01311000", street: "Rua A", number: "1", district: "Centro", city: "São Paulo", state: "SP", cardLast4: "0000", items: [] };
  const abrir = () => render(
    <MemoryRouter initialEntries={["/pedidos/1"]}>
      <ToastProvider><AuthProvider><CartProvider>
        <Routes><Route path="/pedidos/:id" element={<PedidoDetalhe />} /></Routes>
      </CartProvider></AuthProvider></ToastProvider>
    </MemoryRouter>
  );

  it("só o 404 diz que o pedido não foi encontrado", async () => {
    rotas["/api/orders/1"] = () => json({ error: "Pedido não encontrado." }, 404);
    abrir();
    expect(await screen.findByRole("heading", { name: "Pedido não encontrado" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Meus pedidos" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it.each([
    ["sem conexão", undefined, /Não conseguimos falar com a loja agora\. Confira a sua internet/],
    ["com erro 500", () => json({ error: "Erro interno." }, 500), /Erro interno/],
  ])("%s, diz que não carregou e recupera em Tentar de novo", async (_caso, resposta, texto) => {
    if (resposta) rotas["/api/orders/1"] = resposta;
    abrir();
    expect(await screen.findByRole("heading", { name: "Não foi possível carregar o pedido" })).toBeTruthy();
    expect(screen.getByText(texto)).toBeTruthy();
    expect(screen.queryByText(/não encontrado/)).toBeNull();
    expect(screen.getByRole("link", { name: "Meus pedidos" })).toBeTruthy();
    rotas["/api/orders/1"] = () => json({ order: pedido });
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(await screen.findByRole("heading", { name: "Pedido #1" })).toBeTruthy();
    expect(screen.queryByText("Não foi possível carregar o pedido")).toBeNull();
  });

  /* A lista e o pedido, com os fins possíveis da nova tentativa (#78) */
  it.each([
    ["a lista", "/api/orders", () => montar("/pedidos", <Pedidos />), () => json({ orders: [pedido] }), "Meus pedidos"],
    ["a lista vazia", "/api/orders", () => montar("/pedidos", <Pedidos />), () => json({ orders: [] }), "Você ainda não fez pedidos"],
    ["o pedido", "/api/orders/1", abrir, () => json({ order: pedido }), "Pedido #1"],
    ["o pedido que não existe", "/api/orders/1", abrir, () => json({ error: "Pedido não encontrado." }, 404), "Pedido não encontrado"],
  ])("em Tentar de novo, %s: o botão espera na tela, e o foco volta a ele na falha e vai ao título no sucesso", async (_caso, rota, tela, resposta, titulo) => {
    tela();
    const botao = await screen.findByRole("button", { name: "Tentar de novo" });
    const pedidos = () => vi.mocked(fetch).mock.calls.filter(([url]) => url === rota).length;
    botao.focus();
    fireEvent.click(botao);
    const esperando = screen.getByRole("button", { name: "Carregando…" });
    expect([esperando, document.activeElement, esperando.getAttribute("aria-disabled")]).toEqual([botao, botao, "true"]);
    const antes = pedidos();
    fireEvent.click(esperando);
    /* Falhou de novo: o mesmo botão, com o foco */
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBe(botao);
    expect(pedidos(), "apertar enquanto carrega não pede outra vez").toBe(antes);
    expect([document.activeElement, botao.getAttribute("aria-disabled")]).toEqual([botao, "false"]);

    rotas[rota] = resposta;
    fireEvent.click(botao);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { name: titulo })));
  });

  /* O clique cai entre a tela mudar e os efeitos do React rodarem: é o que acontece num aparelho lento (#115) */
  it("clicar de novo no instante em que a tentativa falha não perde o foco", async () => {
    abrir();
    const botao = await screen.findByRole("button", { name: "Tentar de novo" });
    botao.focus();
    const falhou = new Promise<void>((pronto) => {
      const olho = new MutationObserver(() => {
        if (botao.getAttribute("aria-disabled") !== "false") return;
        olho.disconnect();
        rotas["/api/orders/1"] = () => json({ order: pedido });
        botao.click();
        pronto();
      });
      fireEvent.click(botao);
      olho.observe(botao, { attributes: true });
    });
    await waitFor(() => falhou);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Pedido #1" })));
  });

  it("quem saiu do botão enquanto carregava não perde o lugar", async () => {
    abrir();
    fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));
    const outro = document.body.appendChild(document.createElement("button"));
    outro.focus();
    rotas["/api/orders/1"] = () => json({ order: pedido });
    fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));
    await screen.findByRole("heading", { name: "Pedido #1" });
    expect(document.activeElement).toBe(outro);
    outro.remove();
  });
});

describe("checkout", () => {
  const campo = (nome: string) => document.querySelector<HTMLInputElement>(`[name="${nome}"]`)!;
  const preencher = (valores: Record<string, string>) => Object.entries(valores).forEach(([nome, value]) => fireEvent.change(campo(nome), { target: { value } }));

  it("com a sessão vencida, pede o login e devolve o endereço, sem o cartão", async () => {
    localStorage.setItem("headset:carrinho", JSON.stringify([{ produto: kitty, quantidade: 1 }]));
    rotas["/api/cart/quote"] = () => json(cotacao());
    rotas["/api/orders"] = () => json({ error: "Faça login para continuar." }, 401);
    rotas["/api/auth/login"] = () => json({ user: usuario });
    cep.mockResolvedValue({ street: "Rua Halfeld", neighborhood: "Centro", city: "Juiz de Fora", state: "MG" });
    montar("/checkout", <Protegida><Checkout /></Protegida>, <Route path="/entrar" element={<Entrar />} />);
    const fechar = await screen.findByRole("button", { name: /Fechar pedido · / });
    preencher({ telefone: "32900000000", cep: "36010000" });
    await waitFor(() => expect(campo("rua").value).toBe("Rua Halfeld"));
    preencher({ numero: "100", cartao: "4111111111111111", titular: "ANA LIMA", validade: "1235", cvv: "123" });
    fireEvent.click(fechar);

    await screen.findByText(/Sua sessão terminou/);
    preencher({ email: usuario.email, password: "senha1234" });
    fireEvent.click(screen.getByRole("button", { name: "Entrar" }));
    await screen.findByRole("heading", { name: "Finalizar compra" });
    expect(campo("rua").value).toBe("Rua Halfeld");
    expect(campo("numero").value).toBe("100");
    expect(campo("cartao").value).toBe("");
    expect(campo("cvv").value).toBe("");
  });

  it("com o serviço de CEP fora do ar, o foco vai para a rua", async () => {
    localStorage.setItem("headset:carrinho", JSON.stringify([{ produto: kitty, quantidade: 1 }]));
    rotas["/api/cart/quote"] = () => json(cotacao());
    cep.mockRejectedValue(new Error("fora do ar"));
    montar("/checkout", <Protegida><Checkout /></Protegida>);
    await screen.findByRole("heading", { name: "Finalizar compra" });
    preencher({ cep: "36010000" });
    await screen.findByText(/Serviço de CEP indisponível/);
    await waitFor(() => expect(document.activeElement).toBe(campo("rua")));
  });
});
describe("entrar e criar conta: foco no primeiro campo com erro (#77)", () => {
  const campo = (nome: string) => document.querySelector<HTMLInputElement>(`[name="${nome}"]`)!;
  const preencher = (valores: Record<string, string>) => Object.entries(valores).forEach(([nome, value]) => fireEvent.change(campo(nome), { target: { value } }));
  const enviar = (nome: string) => {
    const botao = screen.getByRole("button", { name: nome });
    botao.focus();
    fireEvent.click(botao);
  };
  /* O campo está com o foco e a mensagem ligada a ele */
  const focoCom = (nome: string, mensagem: string) => {
    expect(document.activeElement).toBe(campo(nome));
    expect(document.getElementById(campo(nome).getAttribute("aria-describedby")!.split(" ")[0])!.textContent).toBe(mensagem);
  };
  beforeEach(() => { rotas["/api/auth/me"] = () => json({ error: "Faça login para continuar." }, 401); });

  it("em Entrar, vai ao e-mail e, com ele certo, à senha", () => {
    montar("/entrar", <Entrar />);
    enviar("Entrar");
    focoCom("email", "Informe um e-mail válido.");
    preencher({ email: usuario.email });
    enviar("Entrar");
    focoCom("password", "Informe a senha.");
  });

  it("em Criar conta, vai ao nome, o primeiro dos três", () => {
    montar("/cadastro", <Entrar modo="cadastro" />);
    enviar("Criar conta");
    focoCom("name", "Informe o nome completo.");
    /* O mesmo erro de novo leva o foco de novo */
    enviar("Criar conta");
    focoCom("name", "Informe o nome completo.");
  });

  it("com o erro vindo da API, vai ao campo que ela apontou", async () => {
    rotas["/api/auth/register"] = () => json({ error: "Já existe uma conta com este e-mail.", details: [{ campo: "email", mensagem: "E-mail já cadastrado." }] }, 409);
    montar("/cadastro", <Entrar modo="cadastro" />);
    preencher({ name: usuario.name, email: usuario.email, password: "senha1234" });
    enviar("Criar conta");
    await screen.findByText("E-mail já cadastrado.");
    /* O React move o foco num passo depois de pôr a mensagem na tela: aqui, o foco se espera */
    await waitFor(() => focoCom("email", "E-mail já cadastrado."));
    /* O aviso leva a Entrar, e some quando o erro é outro (#81) */
    expect(screen.getByRole("link", { name: "Entrar na sua conta" }).getAttribute("href")).toMatch(/^\/entrar/);
    rotas["/api/auth/register"] = () => json({ error: "Erro interno." }, 500);
    fireEvent.click(screen.getByRole("button", { name: "Criar conta" }));
    await screen.findByText("Erro interno.");
    expect(screen.queryByRole("link", { name: "Entrar na sua conta" })).toBeNull();
  });

  it("com o cadastro acima do limite, mostra o aviso e guarda o que foi digitado (#87); a volta do foco ao botão está em e2e/falhas.spec.ts", async () => {
    rotas["/api/auth/register"] = () => json({ error: "Muitas tentativas. Aguarde alguns minutos." }, 429);
    montar("/cadastro", <Entrar modo="cadastro" />);
    preencher({ name: usuario.name, email: usuario.email, password: "senha1234" });
    enviar("Criar conta");
    expect((await screen.findByRole("alert")).textContent).toBe("Muitas tentativas. Aguarde alguns minutos.");
    expect([campo("name").value, campo("email").value, campo("password").value]).toEqual([usuario.name, usuario.email, "senha1234"]);
  });

  it("ao trocar de tela, a senha fica vazia e o e-mail continua; em Entrar, o foco vai à Senha só com o e-mail pronto (#88)", async () => {
    const descricao = () => document.getElementById(campo("password").getAttribute("aria-describedby") ?? "")?.textContent;
    montar("/cadastro", <Entrar modo="cadastro" />, <Route path="/entrar" element={<Entrar />} />);
    fireEvent.click(screen.getByRole("link", { name: "Entrar" }));
    expect(document.activeElement).not.toBe(campo("password"));
    fireEvent.click(screen.getByRole("link", { name: "Criar conta" }));
    preencher({ email: usuario.email, password: "senha1234" });
    const descricaoNoFoco: unknown[] = [];
    campo("password").addEventListener("focus", () => descricaoNoFoco.push(descricao()));
    fireEvent.click(screen.getByRole("link", { name: "Entrar" }));
    expect([campo("email").value, campo("password").value]).toEqual([usuario.email, ""]);
    /* A descrição já está lá quando o foco chega, segue o e-mail e dá lugar ao erro */
    expect(descricaoNoFoco).toEqual([`Entrando como ${usuario.email}`]);
    expect(document.activeElement).toBe(campo("password"));
    preencher({ email: "outro@exemplo.com" });
    expect(descricao()).toBe("Entrando como outro@exemplo.com");
    preencher({ email: "" });
    expect(descricao()).toBeUndefined();
    preencher({ email: usuario.email });
    rotas["/api/auth/login"] = () => json({ error: "E-mail ou senha incorretos." }, 401);
    preencher({ password: "senha5678" });
    enviar("Entrar");
    await screen.findByRole("alert");
    expect(descricao()).toBe("E-mail ou senha incorretos.");
    fireEvent.click(screen.getByRole("link", { name: "Criar conta" }));
    expect([campo("email").value, campo("password").value]).toEqual([usuario.email, ""]);
  });
});
/* fim de paginas.test.tsx */
