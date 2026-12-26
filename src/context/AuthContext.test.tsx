/*
 * AuthContext.test.tsx · Quando a API responde 401 com a aba aberta, o front deixa de achar que há sessão.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../api/client";
import { AuthProvider, useAuth } from "./AuthContext";

function Estado() {
  const { user, carregando, vencida } = useAuth();
  return <p>{carregando ? "carregando" : `${user?.name ?? "ninguém"} · ${vencida ? "vencida" : "ok"}`}</p>;
}
const resposta = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });
const chamar = vi.fn();

beforeEach(() => vi.stubGlobal("fetch", chamar));
afterEach(() => {
  cleanup();
  chamar.mockReset();
  vi.unstubAllGlobals();
});

describe("sessão vencida", () => {
  it("um 401 encerra a sessão no front", async () => {
    chamar.mockResolvedValueOnce(resposta(200, { user: { id: 1, name: "Ana", email: "ana@exemplo.com", role: "customer" } }));
    render(<AuthProvider><Estado /></AuthProvider>);
    await screen.findByText("Ana · ok");
    chamar.mockResolvedValueOnce(resposta(401, { error: "Faça login para continuar." }));
    await expect(api("/orders")).rejects.toMatchObject({ status: 401 });
    await waitFor(() => expect(screen.getByText("ninguém · vencida")).toBeTruthy());
  });

  it("senha errada no login não conta como sessão vencida", async () => {
    chamar.mockResolvedValueOnce(resposta(200, { user: null }));
    render(<AuthProvider><Estado /></AuthProvider>);
    await screen.findByText("ninguém · ok");
    chamar.mockResolvedValueOnce(resposta(401, { error: "E-mail ou senha incorretos." }));
    await expect(api("/auth/login", { method: "POST", json: {} })).rejects.toMatchObject({ status: 401 });
    expect(screen.getByText("ninguém · ok")).toBeTruthy();
  });
});
/* fim de AuthContext.test.tsx */
