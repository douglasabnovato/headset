/* Falhas tratadas: na vitrine, carregamento, erro de rede com nova tentativa e lista vazia; no pedido, a falha de rede */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { letraPronta } from "./letra";
import { comoAdmin } from "./sessao";

/* Só a listagem do catálogo (/api/products e /api/products?...), não o produto do destaque (/api/products/<slug>) */
const LISTAGEM = /\/api\/products(\?.*)?$/;

/* A linha da nova tentativa que também falhou, dentro do aviso que o leitor de tela acompanha (#115) */
const DE_NOVO = "Tentamos de novo e ainda não deu. Espere um pouco antes de tentar outra vez.";
const MAIS_DUAS = "Tentamos mais 2 vezes e ainda não deu. Espere um pouco antes de tentar outra vez.";
const repetida = (page: Page) => page.locator("[role=status], [role=alert]").locator("p", { hasText: "ainda não deu" });

test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, (rota) => rota.abort());
});

test("mostra o carregamento enquanto a API demora", async ({ page }) => {
  let liberar: () => void = () => {};
  const espera = new Promise<void>((resolve) => (liberar = resolve));
  await page.route(LISTAGEM, async (rota) => {
    await espera;
    await rota.continue();
  });
  await page.goto("/");
  await expect(page.getByRole("status").filter({ hasText: "Carregando headphones" })).toBeVisible();
  liberar();
  await expect(page.locator(".produto-card").first()).toBeVisible();
  await expect(page.getByText("Carregando headphones")).toHaveCount(0);
});

test("avisa a falha de rede e recupera com Tentar de novo", async ({ page }) => {
  let falhar = true;
  await page.route(LISTAGEM, (rota) => (falhar ? rota.abort("connectionrefused") : rota.continue()));
  await page.goto("/");
  await expect(page.getByText("Não foi possível carregar o catálogo")).toBeVisible();
  await expect(page.getByText(/Não conseguimos falar com a loja agora/)).toBeVisible();
  await expect(page.locator(".produto-card")).toHaveCount(0);

  falhar = false;
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.locator(".produto-card").first()).toBeVisible();
  await expect(page.getByText("Não foi possível carregar o catálogo")).toHaveCount(0);
});

test("mostra a mensagem de vazio quando o catálogo não tem produtos", async ({ page }) => {
  /* Vitrine sem filtro: sem o mock, a API do seed devolveria produtos */
  await page.route(LISTAGEM, (rota) =>
    rota.fulfill({ json: { items: [], total: 0, page: 1, perPage: 12, pages: 0 } })
  );
  await page.goto("/");
  await expect(page.getByText("Nenhum headphone encontrado")).toBeVisible();
  await expect(page.getByText("A loja ainda não tem produtos.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Ir à primeira página" })).toHaveCount(0);
  await expect(page.locator(".produto-card")).toHaveCount(0);
  await expect(page.getByText("0 produtos encontrados")).toBeAttached();
});

test("o pedido sem conexão não aparece como perdido, a 375 px (#75)", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/auth/me", (rota) => rota.fulfill({ json: { user: { id: 7, name: "Ana Lima", email: "ana@empresa.test", role: "customer" } } }));
  await page.route("**/api/orders/1", (rota) => rota.abort("connectionrefused"));
  await page.goto("/pedidos/1");
  await expect(page.getByRole("heading", { name: "Não foi possível carregar o pedido" })).toBeVisible();
  await expect(page.getByText(/não encontrado/i)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  /* A API responde de novo: o 404 é o único caso em que o pedido não existe */
  await page.unroute("**/api/orders/1");
  await page.route("**/api/orders/1", (rota) => rota.fulfill({ status: 404, json: { error: "Pedido não encontrado." } }));
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("heading", { name: "Pedido não encontrado" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toHaveCount(0);
});
/* Produto (#104): sem conexão, dá para tentar de novo; quando a API diz que ele não existe, tentar não resolve, e só fica o catálogo */
test("o produto que não existe não oferece Tentar de novo, nem depois de uma falha de rede", async ({ page }) => {
  const api = "**/api/products/nao-existe";
  await page.goto("/produto/nao-existe");
  await expect(page.getByRole("heading", { name: "Produto não encontrado" })).toBeVisible();
  await expect(page.locator("#conteudo").getByRole("button")).toHaveCount(0);
  await page.route(api, (rota) => rota.abort("connectionrefused"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Não foi possível carregar o produto" })).toBeVisible();
  const catalogo = page.getByRole("link", { name: "Ver catálogo" });
  await expect(catalogo).toBeVisible();
  /* A linha da segunda falha vem depois dos dois botões, e não entre eles (#115) */
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(repetida(page)).toHaveText(DE_NOVO);
  expect((await repetida(page).boundingBox())!.y).toBeGreaterThan((await catalogo.boundingBox())!.y);
  await page.unroute(api);
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("heading", { name: "Produto não encontrado" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toHaveCount(0);
});
/* No navegador, e não no jsdom: lá o botão desativado às vezes segura o foco, e o teste passava sem a volta (R19 de QA do #110) */
test("com o cadastro acima do limite, o foco sai do botão desativado e volta a ele com o aviso (#87)", async ({ page }) => {
  let liberar: () => void = () => {};
  const espera = new Promise<void>((pronto) => (liberar = pronto));
  await page.route("**/api/auth/register", async (rota) => {
    await espera;
    return rota.fulfill({ status: 429, json: { error: "Muitas tentativas. Aguarde alguns minutos." } });
  });
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill("Ana Lima");
  await page.getByLabel("E-mail").fill("ana@empresa.test");
  await page.getByLabel("Senha").fill("senha1234");
  const botao = page.locator("#conteudo button[type=submit]");
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(botao).toBeDisabled();
  await expect.poll(() => page.evaluate(() => document.activeElement === document.body), "o botão desativado perde o foco").toBe(true);
  liberar();
  await expect(page.getByRole("alert")).toHaveText("Muitas tentativas. Aguarde alguns minutos.");
  await expect(botao).toBeFocused();
});
/* Só com o teclado, a 320 px: o botão não some, o foco não se perde, e ele tem 44 px (#78) */
for (const [caminho, rotaApi, titulo, json] of [
  ["/pedidos", "**/api/orders", "Você ainda não fez pedidos", { orders: [] }],
  ["/pedidos/1", "**/api/orders/1", "Pedido não encontrado", null],
] as const) {
  test(`em ${caminho}, Tentar de novo mantém o lugar de quem usa o teclado (#78)`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 812 });
    await page.route("**/api/auth/me", (rota) => rota.fulfill({ json: { user: { id: 7, name: "Ana Lima", email: "ana@empresa.test", role: "customer" } } }));
    let liberar: () => void = () => {};
    let falhar = true;
    let espera = Promise.resolve();
    await page.route(rotaApi, async (rota) => {
      await espera;
      if (falhar) return rota.abort("connectionrefused");
      return json ? rota.fulfill({ json }) : rota.fulfill({ status: 404, json: { error: "Pedido não encontrado." } });
    });
    await page.goto(caminho);
    const botao = page.locator("#conteudo").getByRole("button");
    await expect(botao).toHaveAccessibleName("Tentar de novo");
    for (const b of await page.locator(".vazio .btn").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    for (let i = 0; i < 20 && !(await botao.evaluate((b) => b === document.activeElement)); i += 1) await page.keyboard.press("Tab");

    for (const aviso of [DE_NOVO, MAIS_DUAS, null]) {
      const ultima = !aviso;
      espera = new Promise((resolve) => (liberar = resolve));
      falhar = !ultima;
      await page.keyboard.press("Enter");
      await expect(botao).toHaveAccessibleName("Carregando…");
      await expect(botao).toBeFocused();
      await expect(botao).toHaveAttribute("aria-disabled", "true");
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      liberar();
      if (ultima) break;
      await expect(botao).toHaveAccessibleName("Tentar de novo");
      await expect(botao).toBeFocused();
      await expect(repetida(page)).toHaveText(aviso);
    }
    await expect(repetida(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: titulo })).toBeFocused();
  });
}
/* Catálogo, admin, carrinho, compra e produto (#104), só com o teclado, a 375 px (#84) */
for (const [caminho, rotaApi, titulo] of [
  ["/", LISTAGEM, "Headphones"],
  ["/admin/produtos", "**/api/products?all=1**", "Produtos"],
  ["/carrinho", "**/api/cart/quote", "Carrinho"],
  ["/checkout", "**/api/cart/quote", "Finalizar compra"],
  ["/produto/headset-kitty-quartz-rosa-quartzo", "**/api/products/headset-kitty-quartz-rosa-quartzo", "Headset Kitty Quartz"],
] as const) {
  test(`em ${caminho}, Tentar de novo mantém o lugar de quem usa o teclado (#84)`, async ({ page }) => {
    await comoAdmin(page);
    /* Com algo no carrinho, para as duas telas que dependem dele */
    await page.goto("/");
    await page.locator(".produto-card button.btn-primary:not([disabled])").first().click();
    await expect(page.getByRole("link", { name: "Carrinho com 1 item" })).toBeVisible();
    await page.setViewportSize({ width: 375, height: 812 });
    let liberar: () => void = () => {};
    let falhar = true;
    let espera = Promise.resolve();
    await page.route(rotaApi, async (rota) => {
      await espera;
      return falhar ? rota.abort("connectionrefused") : rota.continue();
    });
    await page.goto(caminho);
    const botao = page.locator(".tentar-de-novo");
    await expect(botao).toHaveAccessibleName("Tentar de novo");
    for (let i = 0; i < 40 && !(await botao.evaluate((b) => b === document.activeElement)); i += 1) await page.keyboard.press("Tab");
    await expect(botao).toBeFocused();
    await letraPronta(page);
    const parado = (await botao.boundingBox())!;
    expect(parado.height).toBeGreaterThanOrEqual(44);

    for (const aviso of [DE_NOVO, MAIS_DUAS, null]) {
      const ultima = !aviso;
      espera = new Promise((resolve) => (liberar = resolve));
      falhar = !ultima;
      await page.keyboard.press("Enter");
      await expect(botao).toHaveAccessibleName("Carregando…");
      await expect(botao).toBeFocused();
      expect((await botao.boundingBox())!.width, "o botão não muda de largura").toBe(parado.width);
      if (!ultima) {
        const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(violations.map((v) => v.id)).toEqual([]);
      }
      liberar();
      if (ultima) break;
      await expect(botao).toHaveAccessibleName("Tentar de novo");
      await expect(botao).toBeFocused();
      await expect(repetida(page)).toHaveText(aviso);
    }
    await expect(repetida(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { name: titulo, exact: true })).toBeFocused();
    await expect(botao).toHaveCount(0);
  });
}
/* A fonte muda com o sistema de quem visita: a largura não pode depender dela (#84) */
for (const [nome, estilo] of [
  ["letra de máquina", "* { font-family: monospace !important }"],
  ["letra larga", "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; letter-spacing: 2px }"],
  ["letra estreita", "* { font-family: 'Arial Narrow', 'Liberation Sans Narrow', sans-serif !important; letter-spacing: -1px }"],
  ["letra a 200%", "html { font-size: 200% }"],
] as const) {
  test(`com ${nome}, Tentar de novo não muda de tamanho e mostra um texto só (#84)`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    let liberar: () => void = () => {};
    let espera = Promise.resolve();
    await page.route(LISTAGEM, async (rota) => {
      await espera;
      return rota.abort("connectionrefused");
    });
    await page.goto("/");
    await page.addStyleTag({ content: estilo });
    await letraPronta(page);
    const botao = page.locator(".tentar-de-novo");
    await expect(botao).toHaveAccessibleName("Tentar de novo");
    await expect(botao).toHaveText("Tentar de novo", { useInnerText: true });
    const tamanho = async () => {
      const { width, height } = (await botao.boundingBox())!;
      return { width, height };
    };
    const parado = await tamanho();
    expect(parado.height).toBeGreaterThanOrEqual(44);
    espera = new Promise((resolve) => (liberar = resolve));
    await botao.click();
    await expect(botao).toHaveAccessibleName("Carregando…");
    await expect(botao).toHaveText("Carregando…", { useInnerText: true });
    expect(await tamanho(), "o botão não muda de tamanho").toEqual(parado);
    expect(await botao.evaluate((b) => b.scrollWidth <= b.clientWidth), "o texto cabe no botão").toBe(true);
    /* Um em cada linha, ou lado a lado, deixaria um vão no botão */
    const distancia = await botao.evaluate((b) => {
      const [a, c] = [...b.children].map((filho) => filho.getBoundingClientRect());
      return Math.hypot(a.left + a.width / 2 - c.left - c.width / 2, a.top + a.height / 2 - c.top - c.height / 2);
    });
    expect(distancia, "os dois textos têm o mesmo centro").toBeLessThan(1);
    liberar();
    await expect(botao).toHaveAccessibleName("Tentar de novo");
    expect(await tamanho()).toEqual(parado);
  });
}
/* A lista já na tela e a busca seguinte sem rede: o botão fica no mesmo lugar, e nada da lista anterior sobra (#89) */
test("no admin, a busca que falha não deixa a lista anterior embaixo do erro, a 375 px (#89)", async ({ page }) => {
  await comoAdmin(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/admin/produtos");
  const tabela = page.getByRole("table");
  await expect(tabela).toBeVisible();
  let liberar: () => void = () => {};
  let falhar = true;
  let espera = Promise.resolve();
  await page.route("**/api/products?all=1**", async (rota) => {
    await espera;
    return falhar ? rota.abort("connectionrefused") : rota.continue();
  });
  await page.getByLabel("Buscar produto").fill("kitty");
  await page.keyboard.press("Enter");
  const botao = page.locator(".tentar-de-novo");
  await expect(botao).toHaveAccessibleName("Tentar de novo");
  await expect(tabela).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Páginas" })).toHaveCount(0);
  await letraPronta(page);
  const antes = await botao.boundingBox();

  falhar = false;
  espera = new Promise((resolve) => (liberar = resolve));
  await botao.focus();
  await page.keyboard.press("Enter");
  await expect(botao).toHaveAccessibleName("Carregando…");
  await expect(tabela).toHaveCount(0);
  await expect(botao).toBeFocused();
  expect(await botao.boundingBox(), "o botão não sai do lugar").toEqual(antes);
  liberar();
  await expect(tabela).toContainText(/kitty/i);
  await expect(page.getByRole("heading", { name: "Produtos", exact: true })).toBeFocused();
});

test("depois que os dados chegam, a próxima falha começa a contar do zero (#115)", async ({ page }) => {
  let falhar = true;
  await page.route("**/api/cart/quote", (rota) => (falhar ? rota.abort("connectionrefused") : rota.continue()));
  await page.goto("/");
  await page.locator(".produto-card button.btn-primary:not([disabled])").first().click();
  await page.goto("/carrinho");
  const botao = page.locator("#conteudo").getByRole("button", { name: "Tentar de novo" });
  await botao.click();
  await expect(repetida(page)).toHaveText(DE_NOVO);
  falhar = false;
  await botao.click();
  await expect(repetida(page)).toHaveCount(0);
  falhar = true;
  await page.getByRole("button", { name: /Aumentar quantidade/ }).first().click();
  await expect(botao).toBeVisible();
  await expect(repetida(page)).toHaveCount(0);
  /* Mudar a quantidade também busca de novo, mas não é a pessoa tentando: não conta */
  await Promise.all([page.waitForEvent("requestfailed", (r) => r.url().includes("/api/cart/quote")), page.getByRole("button", { name: /Diminuir quantidade/ }).first().click()]);
  await expect(repetida(page)).toHaveCount(0);
  await botao.click();
  await expect(repetida(page)).toHaveText(DE_NOVO);
});

test("trocar o filtro durante a tentativa não conta no filtro novo (#115)", async ({ page }) => {
  let liberar: () => void = () => {};
  let espera = Promise.resolve();
  await page.route(LISTAGEM, async (rota) => {
    await espera;
    return rota.abort("connectionrefused");
  });
  await page.goto("/");
  const botao = page.locator("#conteudo").getByRole("button", { name: "Tentar de novo" });
  await expect(botao).toBeVisible();
  espera = new Promise((pronto) => (liberar = pronto));
  await botao.click();
  await expect(page.locator("#conteudo").getByRole("button", { name: "Carregando…" })).toBeVisible();
  await page.getByLabel("Tipo").selectOption({ index: 1 });
  await expect(page).toHaveURL(/type=/);
  liberar();
  await expect(botao).toBeVisible();
  await expect(repetida(page)).toHaveCount(0);
  await botao.click();
  await expect(repetida(page)).toHaveText(DE_NOVO);
});
/* fim de falhas.spec.ts */
