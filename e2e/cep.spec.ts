/*
 * cep.spec.ts · Para onde vai o foco e o que o aviso diz depois da busca do CEP (#119). A resposta é simulada: nenhum serviço de fora é
 * chamado.
 */
import { expect, test, type Page } from "@playwright/test";
import { letraPronta } from "./letra";
import { comoCliente } from "./sessao";

type Endereco = { logradouro: string; bairro: string; localidade: string; uf: string };
const COMPLETO: Endereco = { logradouro: "Rua Halfeld", bairro: "Centro", localidade: "Juiz de Fora", uf: "MG" };
const SO_CIDADE: Endereco = { logradouro: "", bairro: "", localidade: "Cambira", uf: "PR" };
const SEM_BAIRRO: Endereco = { ...COMPLETO, bairro: "" };
const CEPS: Record<string, Endereco> = { "36010000": COMPLETO, "86890000": SO_CIDADE, "36010001": SEM_BAIRRO };

/* Checkout aberto com um item; de fora, só o ViaCEP responde, e com o endereço simulado */
async function abrir(page: Page) {
  await page.context().route(/^https?:\/\/(?!localhost)/, (rota) => {
    const cep = /viacep\.com\.br\/ws\/(\d{8})/.exec(rota.request().url())?.[1];
    return cep ? rota.fulfill({ json: { cep, ...CEPS[cep] }, headers: { "access-control-allow-origin": "*" } }) : rota.abort();
  });
  await comoCliente(page);
  await page.goto("/");
  await page.locator(".produto-card button.btn-primary:not([disabled])").first().click();
  await page.goto("/checkout");
  await expect(campo(page, "cep")).toBeVisible();
}
const campo = (page: Page, nome: string) => page.locator(`[name="${nome}"]`);
/* Digita no teclado, como quem usa: o foco está no CEP quando a busca começa */
async function digitarCep(page: Page, cep: string) {
  await campo(page, "cep").fill("");
  await campo(page, "cep").pressSequentially(cep);
}
const aviso = (page: Page, texto: string) => expect(page.getByRole("status").filter({ hasText: "encontrad" })).toHaveText(texto);

test("com o endereço completo, o foco vai ao número (#119)", async ({ page }) => {
  await abrir(page);
  await digitarCep(page, "36010000");
  await aviso(page, "Endereço encontrado: Juiz de Fora/MG.");
  await expect(campo(page, "rua")).toHaveValue("Rua Halfeld");
  await expect(campo(page, "bairro")).toHaveValue("Centro");
  await expect(campo(page, "numero")).toBeFocused();
});

test("com o CEP sem rua, o foco vai à rua, e o aviso diz o que falta (#119)", async ({ page }) => {
  await abrir(page);
  await digitarCep(page, "86890000");
  await aviso(page, "Cidade encontrada: Cambira/PR. Preencha a rua e o bairro.");
  await expect(campo(page, "cidade")).toHaveValue("Cambira");
  await expect(campo(page, "uf")).toHaveValue("PR");
  await expect(campo(page, "rua")).toBeFocused();
});

test("com o CEP sem o bairro, o foco vai ao bairro (#119)", async ({ page }) => {
  await abrir(page);
  await digitarCep(page, "36010001");
  await aviso(page, "Endereço encontrado: Juiz de Fora/MG. Preencha o bairro.");
  await expect(campo(page, "bairro")).toBeFocused();
});

test("o que a pessoa digitou fica, e a rua do CEP anterior sai (#119)", async ({ page }) => {
  await abrir(page);
  await campo(page, "rua").fill("Rua das Flores");
  await digitarCep(page, "86890000");
  await aviso(page, "Cidade encontrada: Cambira/PR. Preencha o bairro.");
  await expect(campo(page, "rua")).toHaveValue("Rua das Flores");
  await expect(campo(page, "bairro")).toBeFocused();
  await campo(page, "bairro").fill("Vila Nova");

  /* O CEP completo troca os dois; voltando à cidade sem rua, eles não valem mais */
  await digitarCep(page, "36010000");
  await expect(campo(page, "rua")).toHaveValue("Rua Halfeld");
  await expect(campo(page, "bairro")).toHaveValue("Centro");
  await digitarCep(page, "86890000");
  await aviso(page, "Cidade encontrada: Cambira/PR. Preencha a rua e o bairro.");
  await expect(campo(page, "rua")).toHaveValue("");
  await expect(campo(page, "bairro")).toHaveValue("");
  await expect(campo(page, "rua")).toBeFocused();
});
/* No jsdom este caso passava, e no navegador o foco se perdia: o campo ainda estava desativado */
test("com o serviço de CEP fora do ar, o foco vai à rua (#119)", async ({ page }) => {
  await abrir(page);
  await page.context().route(/viacep/, (rota) => rota.abort());
  await digitarCep(page, "36010000");
  await expect(page.getByText("Serviço de CEP indisponível agora. Preencha o endereço manualmente.")).toBeVisible();
  await expect(campo(page, "rua")).toBeFocused();
});
/* Com a internet lenta, a resposta do primeiro CEP chegava depois e trocava o endereço do segundo */
for (const [como, lento] of [["com o endereço", "responde"], ["com erro", "falha"]] as const) {
  test(`o CEP trocado antes de a busca voltar vale, e a resposta atrasada, ${como}, é descartada`, async ({ page }) => {
    await abrir(page);
    let soltar: () => void = () => {};
    const espera = new Promise<void>((pronto) => (soltar = pronto));
    let voltou: () => void = () => {};
    const atrasada = new Promise<void>((pronto) => (voltou = pronto));
    await page.context().route(/viacep\.com\.br\/ws\/36010000/, async (rota) => {
      await espera;
      await (lento === "falha" ? rota.abort() : rota.fulfill({ json: { cep: "36010000", ...COMPLETO }, headers: { "access-control-allow-origin": "*" } }));
      voltou();
    });
    await digitarCep(page, "36010000");
    await expect(page.getByText("Buscando endereço…")).toBeVisible();

    /* Apagar um número já cancela a busca: os campos voltam, para quem quiser digitar o endereço */
    await page.keyboard.press("Backspace");
    await expect(page.getByText("Buscando endereço…")).toHaveCount(0);
    await expect(campo(page, "rua")).toBeEnabled();
    await expect(campo(page, "cep")).toBeFocused();

    await digitarCep(page, "86890000");
    await aviso(page, "Cidade encontrada: Cambira/PR. Preencha a rua e o bairro.");
    await expect(campo(page, "rua")).toBeFocused();
    soltar();
    await atrasada;
    await page.waitForTimeout(500);
    await aviso(page, "Cidade encontrada: Cambira/PR. Preencha a rua e o bairro.");
    await expect(campo(page, "cidade")).toHaveValue("Cambira");
    await expect(campo(page, "rua")).toHaveValue("");
    await expect(campo(page, "rua")).toBeFocused();
    await expect(page.getByText("Serviço de CEP indisponível")).toHaveCount(0);
  });
}

test("a resposta atrasada não encerra a busca do CEP novo, que ainda leva o foco à rua", async ({ page }) => {
  await abrir(page);
  const soltar: Record<string, () => void> = {};
  for (const [cep, endereco] of [["36010000", COMPLETO], ["86890000", SO_CIDADE]] as const) {
    const espera = new Promise<void>((pronto) => (soltar[cep] = pronto));
    await page.context().route(new RegExp(`viacep\\.com\\.br/ws/${cep}`), async (rota) => {
      await espera;
      await rota.fulfill({ json: { cep, ...endereco }, headers: { "access-control-allow-origin": "*" } });
    });
  }
  const resposta = (cep: string) => page.waitForResponse((r) => r.url().includes(`/ws/${cep}`));
  await digitarCep(page, "36010000");
  await expect(campo(page, "rua")).toBeDisabled();
  await digitarCep(page, "86890000");
  await expect(campo(page, "rua")).toBeDisabled();
  await Promise.all([resposta("36010000"), soltar["36010000"]()]);
  await page.waitForTimeout(500);
  await expect(campo(page, "rua")).toBeDisabled();
  soltar["86890000"]();
  await aviso(page, "Cidade encontrada: Cambira/PR. Preencha a rua e o bairro.");
  await expect(campo(page, "rua")).toBeFocused();
});

test("apagar um número durante a busca e digitar o mesmo de volta busca de novo", async ({ page }) => {
  await abrir(page);
  let soltar: () => void = () => {};
  const espera = new Promise<void>((pronto) => (soltar = pronto));
  await page.context().route(/viacep\.com\.br\/ws\/36010000/, async (rota) => {
    await espera;
    await rota.fulfill({ json: { cep: "36010000", ...COMPLETO }, headers: { "access-control-allow-origin": "*" } });
  });
  await digitarCep(page, "36010000");
  await expect(campo(page, "rua")).toBeDisabled();
  await page.keyboard.press("Backspace");
  await expect(campo(page, "rua")).toBeEnabled();
  await page.keyboard.press("0");
  await expect(campo(page, "rua")).toBeDisabled();
  soltar();
  await aviso(page, "Endereço encontrado: Juiz de Fora/MG.");
  await expect(campo(page, "rua")).toHaveValue("Rua Halfeld");
  await expect(campo(page, "numero")).toBeFocused();
});

test("o aviso do CEP ocupa a linha toda, sem rolar de lado, e continua ligado ao campo (#124)", async ({ page }) => {
  await abrir(page);
  await digitarCep(page, "86890000");
  await aviso(page, "Cidade encontrada: Cambira/PR. Preencha a rua e o bairro.");
  await expect(campo(page, "cep")).toHaveAccessibleDescription("Cidade encontrada: Cambira/PR. Preencha a rua e o bairro.");
  await letraPronta(page);
  const texto = page.locator("#aviso-cep");
  for (const largura of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width: largura, height: 800 });
    const linhas = await texto.evaluate((p) => Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)));
    expect(linhas, `linhas a ${largura} px`).toBeLessThanOrEqual(largura < 768 ? 2 : 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `rolagem a ${largura} px`).toBe(true);
  }
});
/* fim de cep.spec.ts */
