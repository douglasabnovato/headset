/*
 * useNovaTentativa.ts · "Tentar de novo" sem tirar o botão da tela: a falha
 * continua visível enquanto a busca roda, e o foco não se perde (#78, #84).
 */
import { useEffect, useRef, useState } from "react";

type Busca<E> = { erro: E | null; carregando: boolean; recarregar: () => void };

/* `falha` é o erro a mostrar, também durante a nova tentativa. O `botao` e o `titulo` vão nos elementos da tela.
   Com outro `caminho`, a falha do anterior não aparece. */
export function useNovaTentativa<E>({ erro, carregando, recarregar }: Busca<E>, caminho: string) {
  const [anterior, setAnterior] = useState<{ caminho: string; erro: E } | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const falha = erro ?? (carregando && anterior?.caminho === caminho ? anterior.erro : null);

  const tentar = () => {
    if (carregando || !erro) return;
    setAnterior({ caminho, erro });
    recarregar();
  };

  /* A tentativa acabou e o botão saiu: o foco que estava nele vai ao título do que chegou. Quem já foi para outro lugar fica lá */
  useEffect(() => {
    if (carregando || !anterior || botao.current) return;
    if (document.activeElement === document.body) titulo.current?.focus();
    setAnterior(null);
  }, [carregando, anterior]);

  return { falha, tentando: carregando, tentar, botao, titulo };
}
/* fim de useNovaTentativa.ts */
