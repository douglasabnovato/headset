/*
 * foco.spec.ts · O foco do teclado não se perde quando o botão usado sai da tela (#105).
 */
import { expect, test, type Page } from "@playwright/test";
import { comoCliente } from "./sessao";

test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, (rota) => rota.abort());
});

/* Quatro itens pela vitrine, no carrinho ou nos desejos. Devolve a tela com os nomes na ordem */
async function comQuatro(page: Page, onde: "/carrinho" | "/checkout" | "/desejos") {
  await page.goto("/");
  await expect(page.locator(".produto-card").first()).toBeVisible();
  const botoes = onde === "/desejos" ? page.locator('.produto-card button[aria-pressed="false"]') : page.locator(".produto-card button.btn-primary:not([disabled])");
  const nomes = await botoes.evaluateAll((lista) => lista.slice(0, 4).map((b) => b.closest(".produto-card")!.querySelector("a")!.getAttribute("href")!));
  for (const href of nomes) await page.locator(".produto-card", { has: page.locator(`a[href="${href}"]`) }).first().locator(onde === "/desejos" ? "button[aria-pressed]" : "button.btn-primary").click();
  await page.goto(onde);
  await expect(linhas(page)).toHaveCount(4);
  return linhas(page).evaluateAll((lista) => lista.map((li) => li.querySelector("a")!.getAttribute("href")!));
}
const linhas = (page: Page) => page.locator(".lista-carrinho__item");
const botao = (page: Page, href: string, acao = "remover") => linhas(page).filter({ has: page.locator(`a[href="${href}"]`) }).locator(`[data-acao="${acao}"]`);

for (const [onde, titulo, aviso] of [
  ["/carrinho", "Seu carrinho está vazio", /removido do carrinho/],
  ["/checkout", "Seu carrinho está vazio", /removido do carrinho/],
  ["/desejos", "Sua lista de desejos está vazia", /Removido da lista de desejos/],
] as const) {
  test(`em ${onde}, Remover leva o foco ao vizinho e, no fim, ao título da tela vazia (#105)`, async ({ page }) => {
    if (onde === "/checkout") await comoCliente(page);
    const [a, b, c, d] = await comQuatro(page, onde);
    /* O do meio, o primeiro, o último e o único */
    for (const [sai, fica] of [[b, c], [a, c], [d, c]]) {
      await botao(page, sai).focus();
      await page.keyboard.press("Enter");
      await expect(linhas(page).locator(`a[href="${sai}"]`)).toHaveCount(0);
      await expect(botao(page, fica)).toBeFocused();
      await expect(page.locator(".avisos").getByText(aviso).first()).toBeVisible();
    }
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: titulo })).toBeFocused();
  });
}

test("em /desejos, Mover leva o foco ao Mover do vizinho; se ele está esgotado, ao Remover (#105)", async ({ page }) => {
  /* O terceiro da lista volta esgotado da conferência de preços. A resposta é toda do teste, sem passar pela API */
  let esgotado = 0;
  await page.route("**/api/cart/quote", (rota) => {
    const ids = (rota.request().postDataJSON().items as { productId: number }[]).map((i) => i.productId);
    esgotado ||= ids[2] ?? 0;
    return rota.fulfill({ json: { linhas: ids.map((id) => ({ productId: id, product: { active: true, priceCents: 9900, stock: id === esgotado ? 0 : 5 } })) } });
  });
  const [a, b, c] = await comQuatro(page, "/desejos");
  await expect(botao(page, c, "mover")).toBeDisabled();
  await botao(page, a, "mover").focus();
  await page.keyboard.press("Enter");
  await expect(botao(page, b, "mover")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(botao(page, c)).toBeFocused();
  await expect(linhas(page)).toHaveCount(2);
});

test("segurar o Enter em Remover tira um item só (#105)", async ({ page }) => {
  const [a, b] = await comQuatro(page, "/carrinho");
  await botao(page, a).focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(botao(page, b)).toBeFocused();
  await expect(linhas(page)).toHaveCount(3);
});

test("Esvaziar carrinho leva o foco ao título da tela vazia, e abrir o carrinho já vazio não mexe no foco (#105)", async ({ page }) => {
  await page.goto("/carrinho");
  const titulo = page.getByRole("heading", { name: "Seu carrinho está vazio" });
  await expect(titulo).toBeVisible();
  await expect(titulo).not.toBeFocused();
  await comQuatro(page, "/carrinho");
  await page.getByRole("button", { name: "Esvaziar carrinho" }).focus();
  await page.keyboard.press("Enter");
  await expect(titulo).toBeFocused();
});
/* fim de foco.spec.ts */
