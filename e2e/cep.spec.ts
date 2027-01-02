/*
 * cep.spec.ts · Para onde vai o foco e o que o aviso diz depois da busca do CEP (#119). A resposta é simulada: nenhum serviço de fora é
 * chamado.
 */
import { expect, test, type Page } from "@playwright/test";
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
/* fim de cep.spec.ts */
