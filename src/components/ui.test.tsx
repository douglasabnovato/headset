/*
 * ui.test.tsx · O campo de quantidade aceita ser apagado e digitado de novo, sem passar do estoque.
 */
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Quantidade } from "./ui";

function Exemplo({ inicial = 1, max = 5 }: { inicial?: number; max?: number }) {
  const [n, setN] = useState(inicial);
  return <><Quantidade valor={n} max={max} onChange={setN} rotulo="Headset Kitty" /><output>{n}</output></>;
}
const campo = () => screen.getByLabelText("Quantidade de Headset Kitty", { selector: "input" }) as HTMLInputElement;
const aceito = () => document.querySelector("output")!.textContent;

afterEach(cleanup);

describe("Quantidade", () => {
  it("deixa apagar o número e digitar outro", () => {
    render(<Exemplo />);
    fireEvent.change(campo(), { target: { value: "" } });
    expect(campo().value).toBe("");
    expect(aceito()).toBe("1");
    fireEvent.change(campo(), { target: { value: "3" } });
    expect(aceito()).toBe("3");
  });

  it("vazio ao sair volta à última quantidade aceita", () => {
    render(<Exemplo inicial={2} />);
    fireEvent.change(campo(), { target: { value: "" } });
    fireEvent.blur(campo());
    expect(campo().value).toBe("2");
  });

  it("acima do estoque fica no máximo, ao sair ou no Enter", () => {
    render(<Exemplo />);
    fireEvent.change(campo(), { target: { value: "12" } });
    fireEvent.keyDown(campo(), { key: "Enter" });
    expect(campo().value).toBe("5");
    expect(aceito()).toBe("5");
  });
});
/* fim de ui.test.tsx */
