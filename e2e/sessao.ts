/* Sessão do admin dos testes: entra uma vez só (sessao.setup.ts) e cada teste reaproveita o cookie (#80).
   A API aceita 10 tentativas de login a cada 15 minutos; teste novo que precise do admin usa comoAdmin, sem entrar de novo */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { BrowserContext, Page } from "@playwright/test";

/* Conta de administração do seed (server/src/db/seed.ts); o e2e usa o banco em memória */
export const ADMIN = { email: "admin@headset.dev", senha: "Admin@123" };

/* O test-results/ fica fora do Git e é esvaziado a cada execução */
const ARQUIVO = "test-results/.sessao/admin.json";

/* Só os cookies: tema e carrinho guardados no navegador mudariam os outros testes */
export async function guardarSessao(context: BrowserContext) {
  mkdirSync(dirname(ARQUIVO), { recursive: true });
  writeFileSync(ARQUIVO, JSON.stringify(await context.cookies()));
}

/* Põe a sessão do admin na página; vale a partir do próximo goto */
export async function comoAdmin(page: Page) {
  await page.context().addCookies(JSON.parse(readFileSync(ARQUIVO, "utf8")));
}
/* fim de sessao.ts */
