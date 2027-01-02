/* Espera a letra da loja chegar (#103). Ela só é pedida depois do load: quem mede largura ou posição antes disso pode pegar a letra do sistema
   numa medida e a da loja na outra. O document.fonts.ready sozinho não serve: sem os 4 pesos declarados, ele já responde que está pronto */
import type { Page } from "@playwright/test";

export async function letraPronta(page: Page) {
  await page.waitForFunction(() => [...document.fonts].filter((f) => f.family.replace(/"/g, "") === "Poppins").length === 4, null, { timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForSelector("html[data-letra=pronta]"); // o cabeçalho e o destaque trocam por último (#122)
}
/* fim de letra.ts */
