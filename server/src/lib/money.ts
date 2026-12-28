/*
 * money.ts · Utilitários de valores e texto: frete, preço digitado, busca e slug.
 */
import { config } from "../config.js";

/* Frete fixo, grátis a partir do valor configurado. */
export function calcularFrete(subtotalCents: number) {
  return subtotalCents === 0 || subtotalCents >= config.freteGratisAPartirCents ? 0 : config.freteCents;
}

/* Lê um preço digitado: "1.299,00", "199,90", "199.90" e "1.299" (ponto em grupos de três é milhar). */
export function lerReais(texto: string) {
  const v = texto.trim();
  if (v.includes(",")) return Number(v.replace(/\./g, "").replace(",", "."));
  return Number(/^\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, "") : v);
}

/* Texto para comparar na busca: sem acento, minúsculo e só com letras, números e espaços. */
export function paraBusca(texto: string) {
  return slugify(texto).replace(/-/g, " ");
}

/* Gera um slug amigável para URL a partir do nome. */
export function slugify(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
/* fim de money.ts */
