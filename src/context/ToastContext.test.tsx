/*
 * ToastContext.test.tsx · Nenhum aviso sai antes do tempo: os da mesma ação se juntam, e os outros esperam a vez.
 */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VARIOS } from "../lib/avisos";
import { ToastProvider, useToast } from "./ToastContext";

let avisar: ReturnType<typeof useToast>;
const Ligar = () => ((avisar = useToast()), null);
const textos = () => [...document.querySelectorAll(".aviso")].map((a) => a.lastChild!.textContent);
const esperar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const remover = (item: number) => act(() => avisar(`P${item} removido do carrinho.`, "info", { item, varios: VARIOS.foraDoCarrinho }));
const celular = (sim: boolean) => vi.stubGlobal("matchMedia", () => ({ matches: sim }));

beforeEach(() => {
  vi.useFakeTimers();
  celular(false);
  render(<ToastProvider><Ligar /></ToastProvider>);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("avisos", () => {
  it("junta os da mesma ação num só, e o tempo recomeça a cada um", () => {
    remover(1);
    expect(textos()).toEqual(["P1 removido do carrinho."]);
    for (const item of [2, 3, 4]) { esperar(1000); remover(item); }
    expect(textos()).toEqual(["4 produtos removidos do carrinho."]);
    esperar(3499);
    expect(textos()).toHaveLength(1);
    esperar(1);
    expect(textos()).toEqual([]);
  });

  it("conta o mesmo produto uma vez só, com o texto mais novo", () => {
    for (const q of [1, 2]) act(() => avisar(`P1 no carrinho (${q}).`, "sucesso", { item: 1, varios: VARIOS.noCarrinho }));
    expect(textos()).toEqual(["P1 no carrinho (2)."]);
  });

  for (const [onde, sim, cabem] of [["no computador", false, 2], ["no celular", true, 1]] as const)
    it(`${onde}, o aviso de outra ação espera a vez e fica o tempo inteiro`, () => {
      celular(sim);
      for (const t of ["A", "B", "C"]) act(() => avisar(t));
      expect(textos()).toEqual(["A", "B", "C"].slice(0, cabem));
      esperar(3499);
      expect(textos()).toEqual(["A", "B", "C"].slice(0, cabem));
      esperar(1);
      expect(textos()).toEqual(["A", "B", "C"].slice(cabem, cabem * 2));
      esperar(3499);
      expect(textos()).toHaveLength(1);
    });

  it("o erro aparece na hora, e três avisos depois dele não o tiram antes de 6 s", () => {
    for (const t of ["A", "B"]) act(() => avisar(t));
    act(() => avisar("Falhou", "erro"));
    for (const t of ["C", "D", "E"]) act(() => avisar(t));
    expect(textos()).toEqual(["A", "B", "Falhou"]);
    esperar(5999);
    expect(textos()).toContain("Falhou");
    esperar(1);
    expect(textos()).not.toContain("Falhou");
  });

  it("o mesmo erro de novo troca o elemento, para o leitor de tela falar outra vez", () => {
    act(() => avisar("Sem estoque.", "erro"));
    const antes = document.querySelector(".aviso");
    act(() => avisar("Sem estoque.", "erro"));
    expect(textos()).toEqual(["Sem estoque."]);
    expect(document.querySelector(".aviso")).not.toBe(antes);
  });
});
/* fim de ToastContext.test.tsx */
