/* Celular (375 × 812): axe WCAG A/AA sem violações, sem rolagem lateral e o caminho da compra só com o teclado (#46) */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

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

/* Cria uma conta nova a partir do checkout bloqueado e espera o formulário de entrega */
async function criarContaAteOCheckout(page: Page, apelido: string) {
  await page.waitForURL(/entrar/);
  await page.getByRole("link", { name: "Criar conta" }).click();
  await page.locator('[name="name"]').fill("Cliente de Teste");
  await page.locator('[name="email"]').fill(`celular.${apelido}.${Date.now()}@empresa.test`);
  await page.locator('[name="password"]').fill("senhaDeTeste1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(/checkout/);
  await expect(page.locator('[name="cep"]')).toBeVisible();
}

for (const tema of ["light", "dark"] as const) {
  test.describe(`celular, tema ${tema === "light" ? "claro" : "escuro"}`, () => {
    test.use({ colorScheme: tema, viewport: CELULAR, reducedMotion: "reduce" });

    for (const caminho of ["/", "/entrar", PRODUTO]) {
      test(`axe e sem rolagem lateral em ${caminho}`, async ({ page }) => {
        await page.goto(caminho);
        await expect(page.locator("html")).toHaveAttribute("data-bs-theme", tema);
        await expect(page.getByRole("heading").first()).toBeVisible();
        if (caminho === "/") await expect(page.locator(".produto-card").first()).toBeVisible();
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
      await criarContaAteOCheckout(page, tema);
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
    await criarContaAteOCheckout(page, "320");
    await acoesDentroDoBloco(page);
    await semRolagemLateral(page);
  });
});

test.describe("celular, só com o teclado", () => {
  test.use({ viewport: CELULAR, reducedMotion: "reduce" });

  test("abre o menu, vai ao carrinho, finaliza e chega ao botão do pedido", async ({ page }) => {
    await adicionarUmItem(page);

    /* O menu fechado esconde os links: o Tab precisa passar pelo botão do menu e abri-lo com Enter */
    const botaoMenu = page.getByRole("button", { name: "Abrir menu" });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Carrinho com 1 item" })).toBeHidden();
    await tabAte(page, botaoMenu);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Fechar menu" })).toHaveAttribute("aria-expanded", "true");

    const carrinho = page.getByRole("link", { name: "Carrinho com 1 item" });
    await expect(carrinho).toBeVisible();
    await tabAte(page, carrinho);
    await page.keyboard.press("Enter");
    await page.waitForURL(/carrinho/);

    const finalizar = page.getByRole("button", { name: /Finalizar compra/ });
    await tabAte(page, finalizar);
    await page.keyboard.press("Enter");
    await criarContaAteOCheckout(page, "teclado");

    /* No checkout, o botão que fecha o pedido também é alcançado só com Tab */
    const fecharPedido = page.locator("form").getByRole("button", { name: /pedido|pagar|confirmar/i }).last();
    await expect(fecharPedido).toBeVisible();
    await page.locator('[name="cep"]').focus();
    await tabAte(page, fecharPedido);
    await semRolagemLateral(page);
  });
});
