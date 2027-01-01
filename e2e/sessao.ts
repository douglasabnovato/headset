/* Sessões dos testes: o admin entra e o cliente cria a conta uma vez só (sessao.setup.ts), e cada teste reaproveita o cookie (#80, #87).
   A API aceita 10 logins e 10 cadastros a cada 15 minutos; teste novo que precise de alguém logado usa comoAdmin ou comoCliente */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { BrowserContext, Page } from "@playwright/test";

/* Conta de administração do seed (server/src/db/seed.ts); o e2e usa o banco em memória */
export const ADMIN = { email: "admin@headset.dev", senha: "Admin@123" };

/* O test-results/ fica fora do Git e é esvaziado a cada execução */
const PASTA = "test-results/.sessao";
type Quem = "admin" | "cliente";

/* Só os cookies: tema e carrinho guardados no navegador mudariam os outros testes */
export async function guardarSessao(context: BrowserContext, quem: Quem) {
  mkdirSync(PASTA, { recursive: true });
  writeFileSync(`${PASTA}/${quem}.json`, JSON.stringify(await context.cookies()));
}

/* Põem a sessão na página; valem a partir do próximo goto */
const usar = (quem: Quem) => async (page: Page) => page.context().addCookies(JSON.parse(readFileSync(`${PASTA}/${quem}.json`, "utf8")));
export const comoAdmin = usar("admin");
export const comoCliente = usar("cliente");
/* fim de sessao.ts */
