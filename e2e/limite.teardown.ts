/* Roda depois de todos os testes: avisa, pela causa, quando a suíte chega perto do limite de login da API (#80).
   Sem isto, quem estourasse o limite veria outro teste parar no login, por tempo esgotado */
import { expect, test as conferir } from "@playwright/test";

conferir("a suíte não gasta o limite de login da API", async ({ request }) => {
  const r = await request.post("/api/auth/login", { data: { email: "ninguem@empresa.test", password: "senhaErrada1" } });
  const sobra = Number(r.headers()["ratelimit-remaining"]);
  expect(sobra, `sobraram ${sobra} das 10 tentativas de login: use comoAdmin (e2e/sessao.ts) em vez de entrar pela tela`).toBeGreaterThanOrEqual(3);
  expect(r.status()).toBe(401);
});
/* fim de limite.teardown.ts */
