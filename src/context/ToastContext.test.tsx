/*
 * ToastContext.test.tsx · Nenhum aviso sai antes do tempo nem diz o contrário do que ficou.
 */
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACOES } from "../lib/avisos";
import { ToastProvider, useToast } from "./ToastContext";

let avisar: ReturnType<typeof useToast>;
const Ligar = () => ((avisar = useToast()), null);
const textos = () => [...document.querySelectorAll(".aviso")].map((a) => a.lastChild!.textContent);
const esperar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const remover = (item: number) => act(() => avisar(`P${item} removido do carrinho.`, "info", { item, acao: ACOES.foraDoCarrinho }));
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
    for (const q of [1, 2]) act(() => avisar(`P1 no carrinho (${q}).`, "sucesso", { item: 1, acao: ACOES.noCarrinho }));
    expect(textos()).toEqual(["P1 no carrinho (2)."]);
  });

  for (const [onde, sim, cabem] of [["no computador", false, 2], ["no celular", true, 1]] as const)
    it(`${onde}, o de outra ação espera a vez; com fila, o mais antigo cede em 2 s, e o último fica 3,5 s`, () => {
      celular(sim);
      const nomes = ["A", "B", "C"];
      for (const t of nomes) act(() => avisar(t));
      for (let sai = 0; sai < 3 - cabem; sai++) {
        expect(textos()).toEqual(nomes.slice(sai, sai + cabem));
        esperar(1999);
        expect(textos()).toEqual(nomes.slice(sai, sai + cabem));
        esperar(1);
      }
      expect(textos()).toContain("C");
      esperar(3499);
      expect(textos()).toEqual(["C"]);
      esperar(1);
      expect(textos()).toEqual([]);
    });

  it("se a fila chega depois de 2 s, o aviso cede na hora; sem fila, volta a valer o tempo inteiro", () => {
    celular(true);
    act(() => avisar("A"));
    esperar(2500);
    expect(textos()).toEqual(["A"]);
    act(() => avisar("B"));
    esperar(0);
    expect(textos()).toEqual(["B"]);
  });

  const P = (acao: keyof typeof ACOES, item: number) => act(() => avisar(`P${item} ${acao}`, "info", { item, acao: ACOES[acao] }));
  for (const sim of [false, true])
    it(`a ação contrária tira o produto do aviso antigo, e só o estado final é dito (${sim ? "celular" : "computador"})`, () => {
      celular(sim);
      for (const acao of ["nosDesejos", "foraDosDesejos", "nosDesejos"] as const) {
        P(acao, 1);
        expect(textos()).toEqual([`P1 ${acao}`]);
      }
      P("noCarrinho", 2);
      P("foraDoCarrinho", 2);
      esperar(2000);
      expect(textos()).toContain("P2 foraDoCarrinho");
      expect(textos()).not.toContain("P2 noCarrinho");
    });

  it("de um aviso com vários, sai só o produto que mudou, e o que sobra volta ao próprio texto", () => {
    for (const item of [1, 2, 3]) P("noCarrinho", item);
    P("foraDoCarrinho", 2);
    expect(textos()).toEqual(["2 produtos adicionados ao carrinho.", "P2 foraDoCarrinho"]);
    P("foraDoCarrinho", 3);
    expect(textos()).toEqual(["P1 noCarrinho", "2 produtos removidos do carrinho."]);
  });

  it("mover para o carrinho vale para os dois assuntos", () => {
    P("nosDesejos", 1);
    P("movidos", 1);
    expect(textos()).toEqual(["P1 movidos"]);
  });

  it("só junta ações seguidas: com outra no meio, o último aviso é o da última ação", () => {
    P("noCarrinho", 1);
    P("nosDesejos", 2);
    P("noCarrinho", 3);
    esperar(2000);
    expect(textos()).toEqual(["P2 nosDesejos", "P3 noCarrinho"]);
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
