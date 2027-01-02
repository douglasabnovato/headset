/*
 * useFocoAoRemover.ts · O item sai da lista com o botão que tinha o foco: o foco
 * vai ao vizinho ou, se a lista acabou, ao título da tela vazia (#105).
 */
import { useEffect, useRef, type KeyboardEvent } from "react";

/* `marcar` vem antes de remover. O foco vai ao botão com a mesma `data-acao` no item que ocupou o lugar ou, se era o último, no anterior;
   se esse botão estiver desativado, ao de remover */
export function useFocoAoRemover(total: number) {
  const lista = useRef<HTMLUListElement>(null);
  const saida = useRef<{ posicao: number; acao?: string } | null>(null);

  const marcar = (botao: HTMLElement) => {
    saida.current = { posicao: [...(lista.current?.children ?? [])].indexOf(botao.closest("li")!), acao: botao.dataset.acao };
  };
  /* Com o foco já no vizinho, segurar o Enter removeria um item atrás do outro */
  const semRepetir = (e: KeyboardEvent) => {
    if (e.repeat && e.key === "Enter") e.preventDefault();
  };

  useEffect(() => {
    const { posicao, acao } = saida.current ?? {};
    saida.current = null;
    if (posicao === undefined || !lista.current) return;
    const vizinho = lista.current.children[Math.min(posicao, total - 1)];
    (vizinho?.querySelector<HTMLElement>(`[data-acao="${acao}"]:not(:disabled)`) ?? vizinho?.querySelector<HTMLElement>('[data-acao="remover"]'))?.focus();
  }, [total]);

  return { lista, marcar, semRepetir };
}

/* A lista ficou vazia, e o foco se perdeu com ela: vai ao título da tela vazia. Quem já foi para outro lugar fica lá, e quem abre a página
   com a lista vazia também: o foco já está no conteúdo (App.tsx) */
export function useFocoAoEsvaziar(total: number) {
  const tituloVazio = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (total === 0 && document.activeElement === document.body) tituloVazio.current?.focus();
  }, [total]);
  return tituloVazio;
}
/* fim de useFocoAoRemover.ts */
