/*
 * letra-grande.spec.ts · Com a letra do navegador a 200%, nenhuma tela passa da borda nem corta texto (#90). A fonte muda com o sistema
 * de quem visita, então cada tela roda com quatro tipos de letra.
 */
import { expect, test, type Page } from "@playwright/test";
import { comoAdmin } from "./sessao";

const LETRAS = [
  ["a letra da loja", ""],
  ["letra de máquina", "* { font-family: monospace !important }"],
  ["letra larga", "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; letter-spacing: 2px }"],
  ["letra estreita", "* { font-family: 'Arial Narrow', 'Liberation Sans Narrow', sans-serif !important; letter-spacing: -1px }"],
] as const;

/* A rota e o que prova que ela carregou */
const TELAS = [
  ["/", ".destaque__acoes"],
  ["/?sort=menor-preco", ".produto-card"],
  ["/admin/produtos", ".tabela-admin"],
  ["/admin/relatorios", ".cliente__nome"],
] as const;

/* Espera a tela inteira, os cartões e a fonte da loja: medir antes deles deixava passar um preço partido. Sem rede, vale a do sistema */
async function abrir(page: Page, [rota, pronto]: (typeof TELAS)[number], estilo = "") {
  await page.goto(rota);
  await expect(page.locator(`#conteudo ${pronto}`).first()).toBeVisible();
  if (rota === "/") await expect(page.locator(".produto-card").first()).toBeVisible();
  await page.addStyleTag({ content: `html { font-size: 200% } ${estilo}` });
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

/* Os textos que passam da tela ou do cartão que os corta. O que está numa caixa que rola, o que é só do leitor de tela e o atalho "Pular", fora da tela até o foco, não contam */
async function textosCortados(page: Page) {
  return page.evaluate(() => {
    const textos = document.createTreeWalker(document.querySelector("#root")!, NodeFilter.SHOW_TEXT);
    const cortados: string[] = [];
    while (textos.nextNode()) {
      const no = textos.currentNode as Text;
      const pai = no.parentElement!;
      if (!no.data.trim() || pai.closest(".table-responsive, .visually-hidden, .pular, select, dialog")) continue;
      const trecho = document.createRange();
      trecho.selectNodeContents(no);
      const caixa = trecho.getBoundingClientRect();
      if (!caixa.width) continue;
      const limite = pai.closest(".produto-card, .card, .destaque")?.getBoundingClientRect() ?? { left: 0, right: document.documentElement.clientWidth };
      if (caixa.left < limite.left - 1 || caixa.right > limite.right + 1) cortados.push(`${no.data.trim()} (${Math.round(caixa.right)} de ${Math.round(limite.right)})`);
    }
    return cortados;
  });
}

for (const largura of [320, 375, 768, 1280]) {
  for (const [nome, estilo] of LETRAS) {
    test(`a 200% em ${largura} px, com ${nome}, a loja e o admin cabem na tela (#90)`, async ({ page }) => {
      await comoAdmin(page);
      await page.setViewportSize({ width: largura, height: 812 });
      for (const tela of TELAS) {
        const [rota] = tela;
        await abrir(page, tela, estilo);
        const pagina = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(pagina, `${rota}: a página tem ${pagina} px`).toBeLessThanOrEqual(largura);
        expect(await textosCortados(page), rota).toEqual([]);
      }
    });
  }
}

/* A regra de partir a palavra é só a última saída: com a letra da loja, o preço e o botão ficam inteiros */
for (const largura of [320, 375, 768, 1280]) test(`a 200% em ${largura} px, os preços e o botão do destaque não partem no meio (#90)`, async ({ page }) => {
  await page.setViewportSize({ width: largura, height: 812 });
  for (const tela of TELAS.slice(0, 2)) {
    const [rota] = tela;
    await abrir(page, tela);
    const partidas = await page.evaluate(() =>
      [...document.querySelectorAll(".preco-por, .preco-de, .produto-card__preco, .produto-card s, .btn-game, .destaque__titulo")].flatMap((alvo) => {
        const textos = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT);
        const achadas: string[] = [];
        while (textos.nextNode()) {
          const no = textos.currentNode as Text;
          if (no.parentElement!.closest(".visually-hidden")) continue;
          for (const palavra of no.data.matchAll(/\S+/g)) {
            const trecho = document.createRange();
            trecho.setStart(no, palavra.index);
            trecho.setEnd(no, palavra.index + palavra[0].length);
            if (new Set([...trecho.getClientRects()].map((r) => Math.round(r.top))).size > 1) achadas.push(palavra[0]);
          }
        }
        return achadas;
      }),
    );
    expect(partidas, rota).toEqual([]);
  }
});

test("a 200% em 320 px, a tabela de vendas rola na caixa dela, com as setas (#90)", async ({ page }) => {
  await comoAdmin(page);
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/admin/relatorios");
  const caixa = page.getByRole("region", { name: "Tabela de vendas por estado" });
  await expect(caixa.getByRole("table")).toBeVisible();
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await page.getByRole("link", { name: "← Produtos" }).focus();
  await page.keyboard.press("Tab");
  await expect(caixa).toBeFocused();
  /* O Chrome foca sozinho uma caixa que rola; outros navegadores precisam do atributo */
  await expect(caixa).toHaveAttribute("tabindex", "0");
  for (let i = 0; i < 12; i += 1) await page.keyboard.press("ArrowRight");
  await expect.poll(() => caixa.evaluate((c) => Math.round(c.scrollWidth - c.clientWidth - c.scrollLeft)), "a última coluna aparece").toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
});

test("a 200% em 1280 px, a busca fica ao lado do logotipo, e os links, embaixo (#90)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/entrar");
  const topo = page.locator("#root > header.topo");
  await expect(topo).toBeVisible();
  const caixas = async () => {
    const alvos = [topo.locator(".marca"), topo.getByRole("searchbox"), topo.getByRole("link", { name: "Desejos" })];
    return Promise.all(alvos.map(async (alvo) => (await alvo.boundingBox())!));
  };
  const meio = (c: { y: number; height: number }) => c.y + c.height / 2;
  const [logo, busca, link] = await caixas();
  expect([Math.abs(meio(logo) - meio(busca)) < 10, Math.abs(meio(logo) - meio(link)) < 10], "com a letra normal, tudo numa linha").toEqual([true, true]);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const [logo2, busca2, link2] = await caixas();
  expect(Math.abs(meio(logo2) - meio(busca2))).toBeLessThan(20);
  expect(link2.y).toBeGreaterThan(logo2.y + logo2.height - 1);
});
/* fim de letra-grande.spec.ts */
