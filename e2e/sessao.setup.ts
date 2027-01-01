/* Roda antes de todos os testes: o admin entra pela tela, e a sessão fica guardada para os outros (#80) */
import { expect, test as preparar } from "@playwright/test";
import { ADMIN, guardarSessao } from "./sessao";

preparar("o admin entra pela tela, uma vez", async ({ page, context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, (rota) => rota.abort());
  await page.goto("/entrar?voltar=%2Fadmin%2Fprodutos");
  await page.locator('[name="email"]').fill(ADMIN.email);
  await page.locator('[name="password"]').fill(ADMIN.senha);
  await page.locator("#conteudo").getByRole("button", { name: "Entrar", exact: true }).click();
  /* Pelo caminho: a URL de /entrar já tem "admin" no ?voltar= */
  await page.waitForURL((url) => url.pathname === "/admin/produtos");
  await expect(page.getByRole("table")).toBeVisible();
  await guardarSessao(context);
});
/* fim de sessao.setup.ts */
