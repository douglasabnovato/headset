/* Roda antes de todos os testes: o admin entra e um cliente cria a conta, pela tela; as sessões ficam guardadas para os outros (#80, #87) */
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
  await guardarSessao(context, "admin");
});

preparar("o cliente cria a conta pela tela, uma vez", async ({ page, context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, (rota) => rota.abort());
  await page.goto("/cadastro?voltar=%2Fpedidos");
  await page.locator('[name="name"]').fill("Cliente de Teste");
  await page.locator('[name="email"]').fill(`sessao.${Date.now()}@empresa.test`);
  await page.locator('[name="password"]').fill("senhaDeTeste1");
  await page.locator("#conteudo").getByRole("button", { name: "Criar conta", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/pedidos");
  await guardarSessao(context, "cliente");
});
/* fim de sessao.setup.ts */
