/* Celular (375 × 812): axe WCAG A/AA sem violações, sem rolagem lateral e o caminho da compra só com o teclado (#46) */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { letraPronta } from "./letra";
import { comoAdmin, comoCliente } from "./sessao";

const PRODUTO = "/produto/headset-kitty-quartz-rosa-quartzo";
const CELULAR = { width: 375, height: 812 };

test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, (rota) => rota.abort());
});

/* Roda o axe na página inteira e devolve "regra: alvo" de cada violação, de qualquer gravidade */
async function violacoes(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/* Rolagem lateral: a página não pode ser mais larga que a janela. Devolve as larguras para a mensagem do erro dizer quanto passou */
async function larguras(page: Page) {
  return page.evaluate(() => ({ pagina: document.documentElement.scrollWidth, janela: window.innerWidth }));
}

async function semRolagemLateral(page: Page) {
  const { pagina, janela } = await larguras(page);
  expect(pagina, `a página tem ${pagina} px numa janela de ${janela} px`).toBeLessThanOrEqual(janela);
}

/* Aperta Tab até o foco chegar no elemento; falha se não chegar em 80 toques */
async function tabAte(page: Page, alvo: ReturnType<Page["locator"]>) {
  for (let i = 0; i < 80; i += 1) {
    if (await alvo.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press("Tab");
  }
  expect(await alvo.evaluate((el) => el === document.activeElement), "o foco não chegou ao elemento só com Tab").toBe(true);
}

/* Põe 1 produto no carrinho pela vitrine */
async function adicionarUmItem(page: Page) {
  await page.goto("/");
  await page.locator(".produto-card button.btn-primary:not([disabled])").first().click();
  /* No celular o menu começa fechado: o link do carrinho existe, mas fica fora da árvore de acessibilidade até o menu abrir */
  await expect(page.locator('a.carrinho-link[aria-label="Carrinho com 1 item"]')).toBeAttached();
}

/* Do checkout bloqueado ao formulário de entrega, com a conta de cliente da suíte */
async function entrarNoCheckout(page: Page) {
  await page.waitForURL(/entrar/);
  await comoCliente(page);
  await page.goto("/checkout");
  await expect(page.locator('[name="cep"]')).toBeVisible();
}

for (const tema of ["light", "dark"] as const) {
  test.describe(`celular, tema ${tema === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: tema, viewport: CELULAR, reducedMotion: "reduce" });

    /* A home com filtro também: o "Limpar filtros" só aparece nela (R19 de QA do #62) */
    for (const caminho of ["/", "/?sort=menor-preco", "/entrar", PRODUTO]) {
      test(`axe e sem rolagem lateral em ${caminho}`, async ({ page }) => {
        await page.goto(caminho);
        await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);
        await expect(page.getByRole("heading").first()).toBeVisible();
        if (caminho.startsWith("/?") || caminho === "/") await expect(page.locator(".produto-card").first()).toBeVisible();
        if (caminho.startsWith("/?")) await expect(page.getByRole("button", { name: "Limpar filtros" }).first()).toBeVisible();
        if (caminho === PRODUTO) await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await violacoes(page)).toEqual([]);
        await semRolagemLateral(page);
      });
    }

    test("axe e sem rolagem lateral com o menu aberto", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);
      await page.getByRole("button", { name: "Abrir menu" }).click();
      await expect(page.getByRole("link", { name: /^Carrinho com/ })).toBeVisible();
      expect(await violacoes(page)).toEqual([]);
      await semRolagemLateral(page);
    });

    test("axe e sem rolagem lateral no carrinho com item e no checkout", async ({ page }) => {
      await adicionarUmItem(page);
      await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);

      await page.goto("/carrinho");
      await expect(page.getByRole("button", { name: /Finalizar compra/ })).toBeVisible();
      expect(await violacoes(page)).toEqual([]);
      await semRolagemLateral(page);

      await page.getByRole("button", { name: /Finalizar compra/ }).click();
      await entrarNoCheckout(page);
      expect(await violacoes(page)).toEqual([]);
      await semRolagemLateral(page);
    });
  });
}

/* A 320 px (o menor celular comum), cada linha do carrinho guarda as ações dentro do próprio bloco e a página não rola para o lado */
async function acoesDentroDoBloco(page: Page) {
  const fora = await page.locator(".lista-carrinho__item").evaluateAll((itens) =>
    itens.flatMap((item) => {
      const bloco = item.querySelector(".lista-carrinho__info")!.getBoundingClientRect();
      return [...item.querySelectorAll(".lista-carrinho__info button, .lista-carrinho__info input")]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.right > bloco.right + 0.5)
        .map((r) => `passa ${Math.round(r.right - bloco.right)} px do bloco`);
    }));
  expect(fora).toEqual([]);
}

test.describe("celular estreito, 320 px", () => {
  test.use({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });

  test("carrinho e checkout sem rolagem lateral e com as ações dentro da linha", async ({ page }) => {
    await adicionarUmItem(page);
    await page.goto("/carrinho");
    await expect(page.getByRole("button", { name: /Finalizar compra/ })).toBeVisible();
    await acoesDentroDoBloco(page);
    await semRolagemLateral(page);

    await page.getByRole("button", { name: /Finalizar compra/ }).click();
    await entrarNoCheckout(page);
    await acoesDentroDoBloco(page);
    await semRolagemLateral(page);
  });
});

/* "Remover" com pelo menos 44 px de altura, o alvo de toque da casa, no carrinho e no checkout (#51). Antes era btn-sm, com cerca de 31 px */
async function alturasDoRemover(page: Page) {
  const alturas = await page.getByRole("button", { name: /^Remover .* do carrinho$/ }).evaluateAll((botoes) => botoes.map((b) => b.getBoundingClientRect().height));
  expect(alturas.length).toBeGreaterThan(0);
  for (const a of alturas) expect(a, `o Remover tem ${a} px de altura`).toBeGreaterThanOrEqual(44);
  /* Longe do "+": pelo menos 16 px, na mesma linha ou, se o Remover descer, na vertical (R19 de UX/UI do #56, notas 1 e 0) */
  const distancias = await page.locator(".lista-carrinho__acoes").evaluateAll((linhas) =>
    linhas.map((linha) => {
      const mais = linha.querySelector('button[aria-label^="Aumentar"]')!.getBoundingClientRect();
      const remover = linha.querySelector(".lista-carrinho__remover")!.getBoundingClientRect();
      return remover.top >= mais.bottom ? remover.top - mais.bottom : remover.left - mais.right;
    }));
  for (const d of distancias) expect(d, `o Remover fica a ${d} px do "+"`).toBeGreaterThanOrEqual(16);
}

/* Na página do produto, o − e o + também com 44 × 44 px, e a quantidade e o "Adicionar ao carrinho" dentro da tela (R19 de UX/UI do #58).
   Todos os botões da página com pelo menos 44 px de altura: a lista de desejos tinha 38 px (#59) */
async function quantidadeDoProduto(page: Page) {
  await page.getByRole("button", { name: "Adicionar ao carrinho" }).waitFor();
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  const botoes = await page.locator("main article button").evaluateAll((bs) => bs.map((b) => [(b.getAttribute("aria-label") || b.textContent || "").trim(), b.getBoundingClientRect().height] as const));
  expect(botoes.length).toBeGreaterThanOrEqual(4);
  for (const [nome, a] of botoes) expect(a, `"${nome}" tem ${a} px de altura`).toBeGreaterThanOrEqual(44);
  for (const nome of ["Diminuir", "Aumentar"]) {
    const caixa = (await page.getByRole("button", { name: new RegExp(`^${nome} quantidade de`) }).boundingBox())!;
    expect(caixa.width, `o ${nome} tem ${caixa.width} px de largura`).toBeGreaterThanOrEqual(44);
    expect(caixa.height, `o ${nome} tem ${caixa.height} px de altura`).toBeGreaterThanOrEqual(44);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(vw);
  }
  const adicionar = (await page.getByRole("button", { name: "Adicionar ao carrinho" }).boundingBox())!;
  expect(adicionar.x + adicionar.width).toBeLessThanOrEqual(vw);
}

/* Na home, todo botão (e link com cara de botão) do main com pelo menos 44 × 44 px (#61). A contagem mínima barra a lista vazia:
   evaluateAll não espera nada (R19 de QA do #60). São 25 alvos ou mais: o destaque (3), os cards (2 por card, 11 na 1ª página) e a paginação */
async function botoesDaHome(page: Page) {
  await page.goto("/");
  await page.locator(".produto-card").first().waitFor();
  await page.locator(".paginacao-vitrine").waitFor();
  /* Os cards contados à parte: o total de alvos (≥ 25) só notava a falta a partir de 3 cards (R19 de QA do #62).
     A 1ª página tem 12 (POR_PAGINA); com ≥ 11, um card a menos passava (reconferência de QA do #62) */
  expect(await page.locator(".produto-card").count()).toBeGreaterThanOrEqual(12);
  const alvos = await page.locator("main button, main a.btn").evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { nome: (e.getAttribute("aria-label") || e.textContent || "").trim(), l: r.width, a: r.height };
  }));
  expect(alvos.length).toBeGreaterThanOrEqual(25);
  for (const { nome, l, a } of alvos) {
    expect(l, `"${nome}" tem ${l} px de largura`).toBeGreaterThanOrEqual(44);
    expect(a, `"${nome}" tem ${a} px de altura`).toBeGreaterThanOrEqual(44);
  }
  /* A barra de filtros: os 3 selects com 44 px de altura; filtrando, o "Limpar filtros" também (#63) */
  const alturaDosFiltros = () => page.locator("form.filtros select, form.filtros button").evaluateAll((els) => els.map((e) => [e.id || (e.textContent || "").trim(), e.getBoundingClientRect().height] as const));
  const selects = await alturaDosFiltros();
  expect(selects.length).toBeGreaterThanOrEqual(3);
  for (const [nome, a] of selects) expect(a, `"${nome}" tem ${a} px de altura`).toBeGreaterThanOrEqual(44);
  await page.locator("#f-ordem").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Limpar filtros" }).first().waitFor();
  const filtrando = await alturaDosFiltros();
  expect(filtrando.length).toBeGreaterThanOrEqual(4);
  for (const [nome, a] of filtrando) expect(a, `"${nome}" tem ${a} px de altura`).toBeGreaterThanOrEqual(44);
}

/* O − e o + com pelo menos 44 × 44 px, e o Remover na mesma linha deles: os botões maiores não o empurram para baixo, nem a 320 px (#57) */
async function botoesDaQuantidade(page: Page) {
  const medidas = await page.locator(".lista-carrinho__acoes").evaluateAll((linhas) =>
    linhas.map((linha) => {
      const [menos, mais] = ["Diminuir", "Aumentar"].map((n) => linha.querySelector(`button[aria-label^="${n}"]`)!.getBoundingClientRect());
      const remover = linha.querySelector(".lista-carrinho__remover")!.getBoundingClientRect();
      return { menos: [menos.width, menos.height], mais: [mais.width, mais.height], mesmaLinha: remover.top < mais.bottom };
    }));
  expect(medidas.length).toBeGreaterThan(0);
  for (const m of medidas) {
    for (const [nome, [l, a]] of [["−", m.menos], ["+", m.mais]] as const) {
      expect(l, `o ${nome} tem ${l} px de largura`).toBeGreaterThanOrEqual(44);
      expect(a, `o ${nome} tem ${a} px de altura`).toBeGreaterThanOrEqual(44);
    }
    expect(m.mesmaLinha, "o Remover desceu para a linha de baixo").toBe(true);
  }
}

/* O que o leitor de tela ouve no total da linha, pela árvore de acessibilidade: um aria-hidden ou display: none no rótulo some daqui (R19 de QA do #56) */
async function totalComRotulo(page: Page) {
  for (const preco of await page.locator(".lista-carrinho__preco").all()) {
    expect(await preco.ariaSnapshot()).toMatch(/Total do item: R\$\s?[\d.]+,\d{2}/);
  }
}

/* A home num teste próprio, nos 2 temas (antes ia dentro do teste do carrinho; R19 de QA do #62) */
for (const tema of ["light", "dark"] as const) {
  test.describe(`home, tema ${tema === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: tema });
    for (const largura of [320, 375, 1280]) {
      test(`home: todos os botões e a barra de filtros com 44 px a ${largura} px`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: 812 });
        await botoesDaHome(page);
        await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);
        await semRolagemLateral(page);
      });
    }
  });
}

/* De 992 a 1199 px, a coluna do pedido no checkout é estreita e o Remover desce para baixo do "+". Tem de ficar a 16 px dele:
   eram 8 px no ab8ee2b, e as outras larguras testadas não passam por essa faixa (parecer da Esp UX/UI de 21/12) */
test("checkout: o Remover fica a pelo menos 16 px do + a 992, 1024 e 1199 px", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 812 });
  await page.goto("/produto/headset-kitty-quartz-rosa-quartzo");
  await adicionarUmItem(page);
  await page.goto("/carrinho");
  await page.getByRole("button", { name: /Finalizar compra/ }).click();
  await entrarNoCheckout(page);
  for (const largura of [992, 1024, 1199]) {
    await page.setViewportSize({ width: largura, height: 812 });
    await alturasDoRemover(page);
    await semRolagemLateral(page);
  }
});

/* O menu recolhido vai até 1199 px e a sacola do checkout fica presa no topo desde 992 px: aberto, o menu tem de ficar por cima dela */
test("checkout: a sacola não cobre o menu aberto a 992, 1024 e 1199 px", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 812 });
  await page.goto("/produto/headset-kitty-quartz-rosa-quartzo");
  await adicionarUmItem(page);
  await page.goto("/carrinho");
  await page.getByRole("button", { name: /Finalizar compra/ }).click();
  await entrarNoCheckout(page);
  await page.getByRole("button", { name: "Abrir menu" }).click();
  for (const largura of [992, 1024, 1199]) {
    await page.setViewportSize({ width: largura, height: 812 });
    await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300);
    const { sobrepoe, cobertos } = await page.evaluate(() => {
      const menu = document.querySelector("header.topo")!.getBoundingClientRect();
      const sacola = document.querySelector(".resumo-card")!.getBoundingClientRect();
      const alvos = [...document.querySelectorAll<HTMLElement>("#menu-principal .nav-link, #menu-principal button, #menu-principal input")];
      const cobertos = alvos.filter((alvo) => {
        const r = alvo.getBoundingClientRect();
        return [r.left + 4, (r.left + r.right) / 2, r.right - 4].some((x) => document.elementFromPoint(x, (r.top + r.bottom) / 2)?.closest(".resumo-card"));
      });
      return { sobrepoe: sacola.top < menu.bottom, cobertos: cobertos.map((alvo) => alvo.textContent || alvo.id) };
    });
    expect(sobrepoe, `a ${largura} px, a sacola e o menu ocupam a mesma altura (senão o teste não prova nada)`).toBe(true);
    expect(cobertos, `a ${largura} px, itens do menu cobertos pela sacola`).toEqual([]);
  }
});

/* Nos 2 temas: uma regra só do tema escuro não pode encolher o Remover nem o − e o + (R19 de QA do #56; #57) */
for (const tema of ["light", "dark"] as const) {
  test.describe(`Remover, − e +, e total do item, tema ${tema === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: tema });

    for (const largura of [320, 375, 1280]) {
      test(`Remover, − e + com 44 px e o total com rótulo no carrinho e no checkout a ${largura} px`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: 812 });
        await page.goto("/produto/headset-kitty-quartz-rosa-quartzo");
        await quantidadeDoProduto(page);
        await semRolagemLateral(page);
        await adicionarUmItem(page);
        await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);
        await page.goto("/carrinho");
        await expect(page.getByRole("button", { name: /Finalizar compra/ })).toBeVisible();
        await alturasDoRemover(page);
        await botoesDaQuantidade(page);
        await totalComRotulo(page);
        await semRolagemLateral(page);

        await page.getByRole("button", { name: /Finalizar compra/ }).click();
        await entrarNoCheckout(page);
        await alturasDoRemover(page);
        await botoesDaQuantidade(page);
        await totalComRotulo(page);
        await semRolagemLateral(page);
      });
    }
  });
}

/* Nome longo sem espaço (como na sonda da R19 da Esp QA): sem o min-width 0 do bloco do meio, a página passa da tela até 640 px */
const NOME_LONGO = "HeadsetSuperUltraGamerProfissionalComMicrofone7.1";

test.describe("carrinho com um nome longo", () => {
  test.use({ reducedMotion: "reduce" });

  for (const largura of [375, 576]) {
    test(`sem rolagem lateral a ${largura} px`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 812 });
      await adicionarUmItem(page);
      await page.goto("/carrinho");
      const nome = page.locator(".lista-carrinho__info a").first();
      await expect(nome).toBeVisible();
      await nome.evaluate((a, texto) => { a.textContent = texto; }, NOME_LONGO);
      await semRolagemLateral(page);
    });
  }
});

/* Foco visível: o contorno ou a sombra com foco diferem do mesmo elemento sem foco */
async function focoVisivel(alvo: ReturnType<Page["locator"]>) {
  const estilo = () => alvo.evaluate((el) => {
    const s = getComputedStyle(el);
    return `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor} | ${s.boxShadow}`;
  });
  await expect.poll(estilo).not.toBe("");
  const comFoco = await estilo();
  await alvo.evaluate((el) => (el as HTMLElement).blur());
  await expect.poll(estilo).not.toBe(comFoco);
  await alvo.focus();
}

/* Chega ao campo só com Tab e digita, se ele ainda estiver vazio */
async function digitarNoCampo(page: Page, nome: string, texto: string) {
  const campo = page.locator(`[name="${nome}"]`);
  await expect(campo).toBeEnabled();
  await tabAte(page, campo);
  if ((await campo.inputValue()) === "") await page.keyboard.type(texto);
}

const quantidade = (page: Page) => page.locator(".lista-carrinho__item input[type=number]");

test.describe("celular, só com o teclado", () => {
  test.use({ viewport: CELULAR, reducedMotion: "reduce" });

  test("da vitrine ao pedido confirmado, só com Tab, Shift+Tab e Enter", async ({ page }) => {
    /* Vitrine: 2 produtos no carrinho, com o foco visível no botão de adicionar */
    await page.goto("/");
    const adicionar = page.locator(".produto-card button.btn-primary:not([disabled])");
    await expect(adicionar.first()).toBeVisible();
    await tabAte(page, adicionar.first());
    await focoVisivel(adicionar.first());
    await page.keyboard.press("Enter");
    await expect(page.locator('a.carrinho-link[aria-label="Carrinho com 1 item"]')).toBeAttached();
    await tabAte(page, adicionar.nth(1));
    await page.keyboard.press("Enter");
    await expect(page.locator('a.carrinho-link[aria-label="Carrinho com 2 itens"]')).toBeAttached();

    /* Menu: o Tab passa pelo botão do menu, o Enter abre, e o link do carrinho aparece */
    await tabAte(page, page.getByRole("button", { name: "Abrir menu" }));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Fechar menu" })).toHaveAttribute("aria-expanded", "true");
    const carrinho = page.getByRole("link", { name: "Carrinho com 2 itens" });
    await tabAte(page, carrinho);
    await page.keyboard.press("Enter");
    await page.waitForURL(/carrinho/);

    /* Carrinho: + e − da 1ª linha, e o Remover da 2ª */
    await expect(quantidade(page)).toHaveCount(2);
    const mais = page.getByRole("button", { name: /^Aumentar quantidade de / }).first();
    await tabAte(page, mais);
    await page.keyboard.press("Enter");
    await expect(quantidade(page).first()).toHaveValue("2");
    const menos = page.getByRole("button", { name: /^Diminuir quantidade de / }).first();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(menos).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(quantidade(page).first()).toHaveValue("1");
    await tabAte(page, page.getByRole("button", { name: /^Remover .* do carrinho$/ }).nth(1));
    await page.keyboard.press("Enter");
    await expect(quantidade(page)).toHaveCount(1);

    /* Finalizar leva ao login; o cadastro é feito só digitando */
    await tabAte(page, page.getByRole("button", { name: /Finalizar compra/ }));
    await page.keyboard.press("Enter");
    await page.waitForURL(/entrar/);
    await tabAte(page, page.getByRole("link", { name: "Criar conta" }));
    await page.keyboard.press("Enter");
    await digitarNoCampo(page, "name", "Cliente de Teste");
    await digitarNoCampo(page, "email", `celular.teclado.${Date.now()}@empresa.test`);
    await digitarNoCampo(page, "password", "senhaDeTeste1");
    await tabAte(page, page.getByRole("button", { name: "Criar conta", exact: true }));
    await page.keyboard.press("Enter");
    await page.waitForURL(/checkout/);

    /* Checkout: todos os campos pelo Tab, sem focus() nem fill(); o CEP de fora está bloqueado e o endereço é digitado */
    await expect(page.getByRole("heading", { name: "Finalizar compra" })).toBeVisible();
    await digitarNoCampo(page, "nome", "Cliente de Teste");
    await digitarNoCampo(page, "email", "cliente@empresa.test");
    await digitarNoCampo(page, "telefone", "11912345678");
    await digitarNoCampo(page, "cep", "01311000");
    await expect(page.getByText(/Preencha o endereço/)).toBeVisible();
    await digitarNoCampo(page, "rua", "Avenida Paulista");
    await digitarNoCampo(page, "numero", "1000");
    await digitarNoCampo(page, "bairro", "Bela Vista");
    await digitarNoCampo(page, "cidade", "São Paulo");
    await digitarNoCampo(page, "uf", "SP");
    await digitarNoCampo(page, "cartao", "4111111111111111");
    await digitarNoCampo(page, "titular", "CLIENTE DE TESTE");
    await digitarNoCampo(page, "validade", "1235");
    await digitarNoCampo(page, "cvv", "123");
    const fecharPedido = page.getByRole("button", { name: /^Fechar pedido · R\$/ });
    await expect(fecharPedido).toBeEnabled();
    await tabAte(page, fecharPedido);
    await semRolagemLateral(page);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: /Pedido #\d+ confirmado/ })).toBeFocused();
  });
});

/* Entrar e Criar conta com erro, só com o teclado: o foco vai ao primeiro campo errado, e a mensagem é a descrição dele (#77) */
for (const [caminho, botao, campo, mensagem] of [["/entrar", "Entrar", "E-mail", "Informe um e-mail válido."], ["/cadastro", "Criar conta", "Nome completo", "Informe o nome completo."]] as const) {
  test(`o erro em ${caminho} leva o foco ao campo, a 320 px (#77)`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(caminho);
    await tabAte(page, page.locator("#conteudo").getByRole("button", { name: botao, exact: true }));
    await page.keyboard.press("Enter");
    const alvo = page.getByRole("textbox", { name: campo, exact: true });
    await expect(alvo).toBeFocused();
    await expect(alvo).toHaveAccessibleDescription(mensagem);
    /* O campo aparece inteiro, sem ficar atrás do cabeçalho preso no topo */
    await letraPronta(page);
    const [caixa, topo] = [(await alvo.boundingBox())!, (await page.locator("#root > header.topo").boundingBox())!];
    expect(caixa.y).toBeGreaterThanOrEqual(topo.y + topo.height);
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(568);
    expect(await violacoes(page)).toEqual([]);
  });
}

/* O e-mail é o da conta de demonstração, e a resposta é a da API: criar conta não gasta o limite de login */
test("com o e-mail já cadastrado, o aviso leva a Entrar e mantém a volta, só com o teclado, a 320 px (#81)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/cadastro?voltar=%2Fcheckout");
  await digitarNoCampo(page, "name", "Cliente de Teste");
  await digitarNoCampo(page, "email", "cliente@headset.dev");
  await digitarNoCampo(page, "password", "senhaDeTeste1");
  await page.keyboard.press("Enter");
  const email = page.getByRole("textbox", { name: "E-mail", exact: true });
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription("E-mail já cadastrado.");
  const link = page.getByRole("alert").getByRole("link", { name: "Entrar na sua conta" });
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await semRolagemLateral(page);
  expect(await violacoes(page)).toEqual([]);

  /* O aviso vem antes do formulário: do E-mail, dois Shift+Tab chegam ao link */
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(link).toBeFocused();
  await letraPronta(page);
  const [alvo, topo] = [(await link.boundingBox())!, (await page.locator("#root > header.topo").boundingBox())!];
  expect(alvo.y, "o cabeçalho preso não cobre o link").toBeGreaterThanOrEqual(topo.y + topo.height);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
  await expect(page).toHaveURL(/\/entrar\?voltar=%2Fcheckout$/);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByText("Entre para finalizar sua compra")).toBeVisible();
  /* O e-mail digitado vem junto; a senha, não, e o foco vai a ela (#88) */
  await expect(page.locator('[name="email"]')).toHaveValue("cliente@headset.dev");
  const senha = page.locator('[name="password"]');
  await expect(senha).toHaveValue("");
  await expect(senha).toBeFocused();
});

/* Pelos links do fim da tela, nos dois sentidos, e pelo Voltar do navegador */
test("trocar entre Criar conta e Entrar leva o e-mail, mas não a senha, só com o teclado, a 320 px (#88)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/cadastro?voltar=%2Fcheckout");
  const [email, senha] = [page.locator('[name="email"]'), page.locator('[name="password"]')];
  const fim = page.locator("#conteudo p.text-center");
  await digitarNoCampo(page, "name", "Cliente de Teste");
  await digitarNoCampo(page, "email", "cliente@empresa.test");
  await digitarNoCampo(page, "password", "senhaDeTeste1");

  await tabAte(page, fim.getByRole("link", { name: "Entrar" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
  await expect(page).toHaveURL(/\/entrar\?voltar=%2Fcheckout$/);
  await expect(page).toHaveTitle("Entrar · Headset Store");
  await expect(email).toHaveValue("cliente@empresa.test");
  await expect(senha).toHaveValue("");
  await expect(senha).toBeFocused();
  await expect(senha).toHaveAccessibleDescription("Entrando como cliente@empresa.test");
  await letraPronta(page);
  const [alvo, topo] = [(await senha.boundingBox())!, (await page.locator("#root > header.topo").boundingBox())!];
  expect(alvo.y, "o cabeçalho preso não cobre a Senha").toBeGreaterThanOrEqual(topo.y + topo.height);
  expect(alvo.y + alvo.height).toBeLessThanOrEqual(568);
  await semRolagemLateral(page);
  expect(await violacoes(page)).toEqual([]);

  await page.keyboard.type("outraSenha2");
  await tabAte(page, fim.getByRole("link", { name: "Criar conta" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Criar conta" })).toBeVisible();
  await expect(page).toHaveURL(/\/cadastro\?voltar=%2Fcheckout$/);
  await expect(page).toHaveTitle("Criar conta · Headset Store");
  await expect(email).toHaveValue("cliente@empresa.test");
  await expect(senha).toHaveValue("");
  await expect(senha).toHaveAccessibleDescription("Mínimo de 8 caracteres, com letra e número.");

  await senha.fill("senhaDeTeste1");
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
  await expect(senha).toHaveValue("");
});

/* O foco vai à Senha, com o texto selecionado, e o aviso a descreve, sem marcá-la como errada (#77). A resposta é simulada, para não
   gastar o limite de login da API (sessao.ts) */
test("com a senha errada, o foco vai à Senha para digitar de novo, a 320 px (#77)", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.route("**/api/auth/login", (rota) => rota.fulfill({ status: 401, json: { error: "E-mail ou senha incorretos." } }));
  await page.goto("/entrar");
  await page.locator('[name="email"]').fill("cliente@empresa.test");
  const senha = page.getByRole("textbox", { name: "Senha", exact: true });
  await senha.fill("senhaErrada1");
  const botao = page.locator("#conteudo").getByRole("button", { name: "Entrar", exact: true });
  /* Duas vezes: o mesmo aviso de novo leva o foco de novo */
  for (const tentativa of ["senhaErrada2", "senhaErrada3"]) {
    await tabAte(page, botao);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("alert")).toHaveText("E-mail ou senha incorretos.");
    await expect(senha).toBeFocused();
    await expect(senha).toHaveAccessibleDescription("E-mail ou senha incorretos.");
    await expect(senha).toHaveAttribute("aria-invalid", "false");
    await page.keyboard.type(tentativa);
    await expect(senha).toHaveValue(tentativa);
  }
  expect(await violacoes(page)).toEqual([]);
});

test("sem conexão ao entrar, o foco continua no botão (#77)", async ({ page }) => {
  await page.route("**/api/auth/login", (rota) => rota.abort("connectionrefused"));
  await page.goto("/entrar");
  await page.locator('[name="email"]').fill("cliente@empresa.test");
  const senha = page.getByRole("textbox", { name: "Senha", exact: true });
  await senha.fill("senhaDeTeste1");
  const botao = page.locator("#conteudo").getByRole("button", { name: "Entrar", exact: true });
  await tabAte(page, botao);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Não conseguimos falar com a loja agora");
  await expect(botao).toBeFocused();
  await expect(senha).toHaveAccessibleDescription("");
});

/* A letra maior do navegador muda o rem, como aqui. O teste não conta linhas: com a Poppins, o logotipo mede 327 px, o mesmo espaço que
   sobra a 375 px, e a quebra muda com o sistema (#90) */
for (const largura of [320, 375]) {
  for (const [nome, estilo] of [
    ["a letra da loja", ""],
    ["letra de máquina", "* { font-family: monospace !important }"],
    ["letra larga", "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; letter-spacing: 2px }"],
    ["letra estreita", "* { font-family: 'Arial Narrow', 'Liberation Sans Narrow', sans-serif !important; letter-spacing: -1px }"],
  ] as const) {
    test(`a 200% em ${largura} px, com ${nome}, o logotipo e o menu cabem e o nome não parte (#90)`, async ({ page }) => {
      await page.setViewportSize({ width: largura, height: 812 });
      await page.goto("/entrar");
      const topo = page.locator("#root > header.topo");
      await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
      await page.addStyleTag({ content: `html { font-size: 200% } ${estilo}` });
      await letraPronta(page);
      const logo = topo.getByRole("link", { name: /^Headset\s?store$/ });
      const menu = topo.getByRole("button", { name: "Abrir menu" });
      const cabe = (caixa: { x: number; width: number }, oque: string) => {
        expect(caixa.x, oque).toBeGreaterThanOrEqual(0);
        expect(caixa.x + caixa.width, oque).toBeLessThanOrEqual(largura);
      };
      cabe((await menu.boundingBox())!, "o menu");
      /* O fone, "Headset" e "store", cada um com o retângulo do texto */
      const partes = await logo.evaluate((a) => {
        const textos = document.createTreeWalker(a, NodeFilter.SHOW_TEXT);
        const achados: { texto: string; x: number; y: number; width: number; height: number }[] = [];
        while (textos.nextNode()) {
          const no = textos.currentNode as Text;
          const texto = no.data.trim();
          if (!texto) continue;
          const trecho = document.createRange();
          trecho.setStart(no, no.data.indexOf(texto));
          trecho.setEnd(no, no.data.indexOf(texto) + texto.length);
          const { x, y, width, height } = trecho.getBoundingClientRect();
          achados.push({ texto, x, y, width, height });
        }
        return achados;
      });
      expect(partes.map((p) => p.texto)).toEqual(["🎧", "Headset", "store"]);
      for (const parte of partes) {
        expect(parte.width, parte.texto).toBeGreaterThan(0);
        cabe(parte, parte.texto);
      }
      const [, headset, store] = partes;
      expect(Math.abs(headset.y - store.y), "o nome fica numa linha só").toBeLessThan(headset.height / 2);
      expect(Math.abs(headset.x + headset.width - store.x), "o store vem colado no Headset").toBeLessThan(10);
      await semRolagemLateral(page);
      await menu.click();
      await expect(topo.getByRole("button", { name: "Fechar menu" })).toBeVisible();
      await logo.click();
      await expect(page).toHaveURL(/\/$/);
    });
  }
}

/* Cabeçalho: todo alvo com pelo menos 44 px de altura, nas rotas principais, nos 2 temas, com o menu aberto no celular (#64).
   A altura do cabeçalho no desktop fica em até 65 px: era 57, e a Decisão LIDER D10 pede o ok do responsável acima de +8 px */
async function alvosDoCabecalho(page: Page, largura: number) {
  /* O cabeçalho da loja, filho direto do #root. Na vitrine, o esqueleto do index.html tem outro header.topo, sem links, que fica na
     tela até a imagem do destaque pintar (até 2,5 s): o teste media esse e achava 0 alvos */
  const topo = page.locator("#root > header.topo");
  await topo.waitFor();
  if (largura < 1200) {
    const abrir = page.getByRole("button", { name: "Abrir menu" });
    const caixa = (await abrir.boundingBox())!;
    expect(caixa.width, `o "Abrir menu" tem ${caixa.width} px de largura`).toBeGreaterThanOrEqual(44);
    expect(caixa.height, `o "Abrir menu" tem ${caixa.height} px de altura`).toBeGreaterThanOrEqual(44);
    await abrir.click();
    await expect(page.getByRole("link", { name: /^Carrinho com/ })).toBeVisible();
  } else {
    const altura = await topo.evaluate((h) => h.getBoundingClientRect().height);
    expect(altura, `o cabeçalho tem ${altura} px de altura no desktop`).toBeLessThanOrEqual(65);
  }
  const alvos = await topo.locator("a:visible, button:visible, input:visible").evaluateAll((els) => els.map((e) => [(e.getAttribute("aria-label") || e.textContent || e.getAttribute("placeholder") || "").trim(), e.getBoundingClientRect().height, e.getBoundingClientRect().width] as const));
  /* O logo, a busca, o "Buscar", Desejos, Entrar, Carrinho e o tema; no celular, mais o "Fechar menu" */
  expect(alvos.length).toBeGreaterThanOrEqual(7);
  for (const [nome, a, l] of alvos) {
    expect(a, `"${nome}" tem ${a} px de altura`).toBeGreaterThanOrEqual(44);
    expect(l, `"${nome}" tem ${l} px de largura`).toBeGreaterThanOrEqual(44);
  }
  return alvos.map(([nome]) => nome);
}

for (const tema of ["light", "dark"] as const) {
  test.describe(`cabeçalho, tema ${tema === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: tema });
    for (const largura of [320, 375, 1280]) {
      test(`cabeçalho com 44 px nas rotas principais a ${largura} px`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: 812 });
        for (const caminho of ["/", PRODUTO, "/carrinho", "/entrar"]) {
          await page.goto(caminho);
          await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);
          await alvosDoCabecalho(page, largura);
          await semRolagemLateral(page);
        }
      });

      /* Logado (R19 de QA do #65): sem login, o "Sair" encolhido passava */
      test(`cabeçalho com 44 px logado como admin a ${largura} px`, async ({ page }) => {
        await page.setViewportSize({ width: largura, height: 812 });
        /* Com o admin, o cabeçalho ganha "Meus pedidos", "Admin" e "Sair" */
        await comoAdmin(page);
        for (const caminho of ["/pedidos", "/admin/produtos", "/"]) {
          await page.goto(caminho);
          await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);
          /* A sessão chega depois da página: espera o "Sair" existir antes de medir */
          await expect(page.locator("header.topo button.nav-link", { hasText: "Sair" })).toBeAttached();
          const nomes = await alvosDoCabecalho(page, largura);
          /* Nomes exatos: /Admin/ casava com o texto escondido do "Sair da conta de Administração" (reconferência de QA do #65) */
          for (const esperado of [/^Meus pedidos$/, /^Admin$/, /^Sair da conta/]) expect(nomes.some((n) => esperado.test(n)), `faltou ${esperado} no cabeçalho`).toBe(true);
          /* No menu recolhido, o "Sair" tem a largura e a borda esquerda do texto dos vizinhos (reconferência de UX/UI do #65) */
          if (largura < 1200) {
            const [sair, admin] = await Promise.all(["button.nav-link", "a.nav-link[href=\"/admin/produtos\"]"].map((sel) => page.locator(`header.topo ${sel}`).first().evaluate((el) => {
              const r = document.createRange(); r.selectNodeContents(el); const t = r.getClientRects()[0];
              return { largura: el.getBoundingClientRect().width, texto: t.left };
            })));
            expect(Math.abs(sair.largura - admin.largura), `o "Sair" tem ${sair.largura} px e o "Admin" ${admin.largura}`).toBeLessThanOrEqual(1);
            expect(Math.abs(sair.texto - admin.texto), `o texto do "Sair" começa em ${sair.texto} e o do "Admin" em ${admin.texto}`).toBeLessThanOrEqual(1);
          }
          await semRolagemLateral(page);
        }
      });
    }
  });
}

/* Busca do cabeçalho (#55): o texto de exemplo aparece inteiro, anônimo e com o admin logado (3 links a mais no cabeçalho).
   Logado, entre 992 e 1199 px, a busca encolhia a 26 px: o menu fica recolhido até 1199 px e, aberto, a busca ocupa a linha.
   A 1200 px ou mais, logado, o campo tem 160 px úteis (o container fica em 1140 px até 1399): o texto de exemplo é "Modelo, cor ou tipo" */
async function exemploCabe(page: Page) {
  /* Mede com a Poppins carregada, a fonte que o visitante vê. Sem ela, a medida dependia da fonte de reserva da máquina: no Windows
     o texto antigo media 219 px e cabia; na CI (Linux), 248 px e não cabia; na Poppins, 245 */
  await page.waitForFunction(() => [...document.fonts].some((f) => f.family.replace(/"/g, "") === "Poppins" && f.status === "loaded"), null, { timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  return page.locator("#busca-topo").evaluate((el: HTMLInputElement) => {
    const cs = getComputedStyle(el);
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const util = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return { util: Math.round(util), texto: Math.ceil(ctx.measureText(el.placeholder).width) };
  });
}
test("busca do cabeçalho com o texto de exemplo inteiro, anônimo e admin, a 992, 1199, 1200 e 1280 px", async ({ page }) => {
  const larguras = [992, 1199, 1200, 1280];
  for (const logado of [false, true]) {
    if (logado) await comoAdmin(page);
    for (const largura of larguras) {
      await page.setViewportSize({ width: largura, height: 812 });
      await page.goto("/");
      if (logado) await expect(page.locator("header.topo button.nav-link", { hasText: "Sair" })).toBeAttached();
      if (largura < 1200) await page.getByRole("button", { name: "Abrir menu" }).click();
      await expect(page.locator("#busca-topo")).toBeVisible();
      const { util, texto } = await exemploCabe(page);
      expect(util, `${logado ? "admin" : "anônimo"} a ${largura} px: o texto de exemplo tem ${texto} px e o campo, ${util} px úteis`).toBeGreaterThanOrEqual(texto);
      await semRolagemLateral(page);
    }
  }
});

/* A troca de página usava a rolagem suave: abrir o menu no meio dela deixava a página nova fora do topo, e o teste da sacola falhava de vez em quando */
test("a página nova já começa no topo, sem rolar até lá", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 812 });
  await page.goto("/");
  await expect(page.locator(".produto-card").first()).toBeVisible();
  /* Espera a letra e o aviso da rolagem até 900: o navegador só avisa no quadro seguinte, e com a máquina lenta isso caía depois da troca de
     endereço. O teste contava o ponto de saída como parada, com a página quieta (CI do #107) */
  await letraPronta(page);
  await page.evaluate(() => new Promise<void>((pronto) => {
    window.addEventListener("scroll", () => requestAnimationFrame(() => requestAnimationFrame(() => pronto())), { once: true });
    window.scrollTo({ top: 900, behavior: "instant" });
  }));
  expect(await page.evaluate(() => window.scrollY)).toBe(900);
  await page.evaluate(() => {
    const paradas: number[] = [];
    (window as unknown as { paradas: number[] }).paradas = paradas;
    window.addEventListener("scroll", () => { if (window.location.pathname !== "/") paradas.push(Math.round(window.scrollY)); });
  });
  await page.locator(".produto-card a").nth(6).evaluate((link: HTMLElement) => link.click());
  await page.waitForURL(/produto/);
  await expect(page.locator(".display-6")).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  /* Ouve mais um pouco: uma rolagem logo depois do topo também conta (R19 de QA do #107) */
  await page.waitForTimeout(500);
  const noCaminho = await page.evaluate(() => (window as unknown as { paradas: number[] }).paradas.filter((y) => y > 0));
  expect(noCaminho, "posições entre o ponto de saída e o topo").toEqual([]);
});
