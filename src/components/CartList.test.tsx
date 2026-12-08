/*
 * CartList.test.tsx · O total de cada linha tem um rótulo para o leitor de tela (#51): na tela, a posição explica
 * o valor; no áudio, sem o rótulo, ouvia-se só "R$ 598,00" depois do "Remover".
 */
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CartProvider, type ItemCarrinho } from "../context/CartContext";
import { ToastProvider } from "../context/ToastContext";
import CartList from "./CartList";

const itens: ItemCarrinho[] = [
  { produto: { id: 1, name: "Headset Kitty", slug: "headset-kitty", imageUrl: "/kitty.png", priceCents: 29900, stock: 5, color: "Rosa" }, quantidade: 2 },
  { produto: { id: 2, name: "Headset Nova", slug: "headset-nova", imageUrl: "/nova.png", priceCents: 19900, stock: 3, color: "Preto" }, quantidade: 1 },
];

function montar(compacta = false) {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <CartProvider>
          <CartList cotacao={null} compacta={compacta} />
        </CartProvider>
      </ToastProvider>
    </MemoryRouter>
  );
}

beforeEach(() => localStorage.setItem("headset:carrinho", JSON.stringify(itens)));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("CartList", () => {
  for (const compacta of [false, true]) {
    it(`diz "Total do item" antes do valor de cada linha (${compacta ? "checkout" : "carrinho"})`, () => {
      const { container } = montar(compacta);
      const totais = [...container.querySelectorAll(".lista-carrinho__preco")];
      expect(totais.map((t) => t.textContent?.replace(/\s/g, " "))).toEqual(["Total do item: R$ 598,00", "Total do item: R$ 199,00"]);
      /* O rótulo fica só para o leitor de tela: na tela, o valor segue sozinho */
      for (const t of totais) expect(t.querySelector(".visually-hidden")?.textContent).toBe("Total do item: ");
    });
  }

  it("mantém o nome do botão Remover com o produto e a cor", () => {
    montar();
    expect(screen.getByRole("button", { name: "Remover Headset Kitty Rosa do carrinho" })).toBeTruthy();
  });
});
