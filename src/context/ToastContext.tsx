/*
 * ToastContext.tsx · Avisos flutuantes acessíveis (role="status"/"alert")
 * para confirmar ações: item adicionado, erro de rede, pedido concluído.
 * Todo aviso fica na tela o tempo de ser lido: os da mesma ação, em seguida, se juntam num só ("4 produtos removidos do carrinho."), e os outros
 * esperam a vez. Nenhum diz o contrário do que ficou: cada produto só aparece no aviso da última ação nele.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Acao } from "../lib/avisos";

type Tipo = "sucesso" | "erro" | "info";
type Juntar = { item: number; acao: Acao };
/* `itens` guarda o texto de cada produto, para quando o aviso volta a ser de um só */
type Aviso = { id: number; vez: number; texto: string; tipo: Tipo; acao?: Acao; itens: Map<number, string> };
type Avisar = (texto: string, tipo?: Tipo, juntar?: Juntar) => void;
const Ctx = createContext<Avisar>(() => {});

let proximo = 0;

/* Troca os produtos de um aviso. Sem nenhum, ele sai da tela na hora: o que dizia deixou de ser verdade */
function comItens(a: Aviso, itens: Aviso["itens"]): Aviso[] {
  if (!itens.size) return [];
  return [{ ...a, vez: a.vez + 1, itens, texto: itens.size > 1 ? a.acao!.varios(itens.size) : [...itens.values()][0] }];
}

function incluir(avisos: Aviso[], texto: string, tipo: Tipo, juntar?: Juntar): Aviso[] {
  const novo = { id: ++proximo, vez: 0, texto, tipo, itens: new Map<number, string>() };
  if (!juntar) {
    const igual = avisos.find((a) => a.tipo === tipo && a.texto === texto && !a.acao);
    return igual ? avisos.map((a) => (a === igual ? { ...a, vez: a.vez + 1 } : a)) : [...avisos, novo];
  }
  const { item, acao } = juntar;
  /* Só com o último: juntar com um mais antigo deixaria o aviso da última ação fora do lugar */
  const ultimo = avisos.filter((a) => a.tipo !== "erro").at(-1);
  const junto = ultimo?.acao === acao ? ultimo : undefined;
  const resto = avisos.flatMap((a) => {
    if (a === junto) return comItens(a, new Map([...a.itens, [item, texto]]));
    if (!a.itens.has(item) || !a.acao?.assuntos.some((x) => acao.assuntos.includes(x))) return [a];
    return comItens(a, new Map([...a.itens].filter(([i]) => i !== item)));
  });
  return junto ? resto : [...resto, { ...novo, acao, itens: new Map([[item, texto]]) }];
}

/* No máximo três, como sempre: um erro, que não espera os outros, e dois dos demais. No celular, um dos demais, para não cobrir a tela (#118) */
function naTela(avisos: Aviso[]) {
  const comuns = window.matchMedia?.("(max-width: 767.98px)").matches ? 1 : 2;
  const mostrar = new Set([...avisos.filter((a) => a.tipo !== "erro").slice(0, comuns), ...avisos.filter((a) => a.tipo === "erro").slice(0, 1)]);
  return avisos.filter((a) => mostrar.has(a));
}

/* O tempo só corre com o aviso na tela, e recomeça quando o texto muda. Com outro à espera, o mais antigo cede a vez antes: 3,5 s depois do
   toque, a confirmação já não parece ligada a ele */
const TEMPO = { erro: 6000, comum: 3500, comFila: 2000 };

function AvisoNaTela({ aviso, cede, aoSair }: { aviso: Aviso; cede: boolean; aoSair: (id: number) => void }) {
  const { id, vez, tipo, texto } = aviso;
  const inicio = useRef({ vez: -1, hora: 0 });
  const dura = tipo === "erro" ? TEMPO.erro : cede ? TEMPO.comFila : TEMPO.comum;
  useEffect(() => {
    if (inicio.current.vez !== vez) inicio.current = { vez, hora: performance.now() };
    const tempo = setTimeout(() => aoSair(id), Math.max(0, inicio.current.hora + dura - performance.now()));
    return () => clearTimeout(tempo);
  }, [id, vez, dura, aoSair]);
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
  const visiveis = naTela(avisos);
  const cede = avisos.some((a) => a.tipo !== "erro" && !visiveis.includes(a)) ? visiveis.find((a) => a.tipo !== "erro") : undefined;
  return (
    <Ctx.Provider value={avisar}>
      {children}
      <div className="avisos" aria-live="polite">
        {/* O mesmo texto de novo troca o elemento, para o leitor de tela falar outra vez */}
        {visiveis.map((a) => <AvisoNaTela key={a.acao ? a.id : `${a.id}-${a.vez}`} aviso={a} cede={a === cede} aoSair={aoSair} />)}
      </div>
    </Ctx.Provider>
  );
}

/* Hook para disparar avisos. */
export const useToast = () => useContext(Ctx);
/* fim de ToastContext.tsx */
