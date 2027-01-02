/*
 * useNovaTentativa.test.tsx · A falha que chega antes de o "Carregando…" aparecer também conta como nova tentativa (#115).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, it } from "vitest";
import { TentarDeNovo } from "../components/ui";
import { useNovaTentativa } from "./useNovaTentativa";

/* Cada busca falha na hora: o erro é outro, e o `carregando` nunca chega à tela */
function Tela() {
  const [erro, setErro] = useState(() => new Error("sem rede"));
  const { falha, titulo, ...tentativa } = useNovaTentativa({ erro, carregando: false, recarregar: () => setErro(new Error("sem rede")) }, "/api/products");
  return <><h1 ref={titulo}>{falha?.message}</h1><TentarDeNovo {...tentativa} /></>;
}

afterEach(cleanup);

it("conta cada tentativa que falha na hora, sem passar pelo Carregando", () => {
  render(<Tela />);
  const botao = screen.getByRole("button", { name: "Tentar de novo" });
  expect(screen.queryByText(/ainda não deu/)).toBeNull();
  fireEvent.click(botao);
  expect(screen.getByText(/^Tentamos de novo e ainda não deu/)).toBeTruthy();
  fireEvent.click(botao);
  expect(screen.getByText(/^Tentamos mais 2 vezes e ainda não deu/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Tentar de novo" })).toBe(botao);
});
/* fim de useNovaTentativa.test.tsx */
