/*
 * ToastContext.tsx · Avisos flutuantes acessíveis (role="status"/"alert")
 * para confirmar ações: item adicionado, erro de rede, pedido concluído.
 * Todo aviso fica na tela o tempo de ser lido: os da mesma ação se juntam num só ("4 produtos removidos do carrinho."), e os outros esperam a vez.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

type Tipo = "sucesso" | "erro" | "info";
/* `varios` escreve o aviso de dois ou mais itens, e é também o que identifica a ação: ver lib/avisos.ts */
type Juntar = { item: number; varios: (quantos: number) => string };
type Aviso = { id: number; vez: number; texto: string; tipo: Tipo; varios?: Juntar["varios"]; itens: number[] };
type Avisar = (texto: string, tipo?: Tipo, juntar?: Juntar) => void;
const Ctx = createContext<Avisar>(() => {});

let proximo = 0;

/* O mesmo item conta uma vez só: quem põe, tira e põe de novo mexeu em um produto, não em dois */
function incluir(avisos: Aviso[], texto: string, tipo: Tipo, juntar?: Juntar): Aviso[] {
  const igual = avisos.find((a) => a.tipo === tipo && (juntar ? a.varios === juntar.varios : a.texto === texto));
  if (!igual) return [...avisos, { id: ++proximo, vez: 0, texto, tipo, varios: juntar?.varios, itens: juntar ? [juntar.item] : [] }];
  const itens = juntar ? [...new Set([...igual.itens, juntar.item])] : [];
  return avisos.map((a) => (a === igual ? { ...a, vez: a.vez + 1, itens, texto: juntar && itens.length > 1 ? juntar.varios(itens.length) : texto } : a));
}

/* No máximo três, como sempre: um erro, que não espera os outros, e dois dos demais. No celular, um dos demais, para não cobrir a tela (#118) */
function naTela(avisos: Aviso[]) {
  const comuns = window.matchMedia?.("(max-width: 767.98px)").matches ? 1 : 2;
  const mostrar = new Set([...avisos.filter((a) => a.tipo !== "erro").slice(0, comuns), ...avisos.filter((a) => a.tipo === "erro").slice(0, 1)]);
  return avisos.filter((a) => mostrar.has(a));
}

/* O tempo só corre com o aviso na tela, e recomeça quando o texto muda */
function AvisoNaTela({ aviso, aoSair }: { aviso: Aviso; aoSair: (id: number) => void }) {
  const { id, vez, tipo, texto } = aviso;
  useEffect(() => {
    const tempo = setTimeout(() => aoSair(id), tipo === "erro" ? 6000 : 3500);
    return () => clearTimeout(tempo);
  }, [id, vez, tipo, aoSair]);
  return (
    <div className={`aviso aviso--${tipo}`} role={tipo === "erro" ? "alert" : "status"}>
      <span aria-hidden="true">{tipo === "erro" ? "!" : tipo === "info" ? "i" : "✓"}</span>
      {texto}
    </div>
  );
}

/* Provedor que desenha a pilha de avisos. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const avisar = useCallback<Avisar>((texto, tipo = "sucesso", juntar) => setAvisos((a) => incluir(a, texto, tipo, juntar)), []);
  const aoSair = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), []);
  return (
    <Ctx.Provider value={avisar}>
      {children}
      <div className="avisos" aria-live="polite">
        {/* O mesmo texto de novo troca o elemento, para o leitor de tela falar outra vez */}
        {naTela(avisos).map((a) => <AvisoNaTela key={a.varios ? a.id : `${a.id}-${a.vez}`} aviso={a} aoSair={aoSair} />)}
      </div>
    </Ctx.Provider>
  );
}

/* Hook para disparar avisos. */
export const useToast = () => useContext(Ctx);
/* fim de ToastContext.tsx */
