/*
 * useNovaTentativa.ts · "Tentar de novo" sem tirar o botão da tela: a falha
 * continua visível enquanto a busca roda, e o foco não se perde (#78, #84).
 */
import { useEffect, useRef, useState } from "react";

type Busca<E> = { erro: E | null; carregando: boolean; recarregar: () => void };

/* `falha` é o erro a mostrar, também durante a nova tentativa. O `botao` e o `titulo` vão nos elementos da tela.
   Com outro `caminho`, a falha do anterior não aparece. `repetidas` conta as novas tentativas que também falharam (#115). */
export function useNovaTentativa<E>({ erro, carregando, recarregar }: Busca<E>, caminho: string) {
  const [anterior, setAnterior] = useState<{ caminho: string; erro: E } | null>(null);
  const [contagem, setContagem] = useState({ caminho, vezes: 0 });
  const rodou = useRef(false); // a busca pode começar um instante depois do clique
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
    if (carregando) {
      rodou.current = true;
      return;
    }
    /* Com a resposta muito rápida, o "carregando" nem chega à tela, e o que muda é o erro. No carrinho, o erro é um texto e pode se repetir */
    const acabou = rodou.current || erro !== anterior?.erro;
    rodou.current = false;
    if (!anterior) return;
    if (!botao.current) {
      if (document.activeElement === document.body) titulo.current?.focus();
    } else if (!acabou) {
      return;
    } else if (anterior.caminho === caminho) {
      setContagem((c) => ({ caminho, vezes: (c.caminho === caminho ? c.vezes : 0) + 1 }));
    }
    /* Só a tentativa que acabou: isto roda um instante depois da tela, e a pessoa já pode ter clicado outra vez */
    setAnterior((atual) => (atual === anterior ? null : atual));
  }, [carregando, erro, anterior, caminho]);

  /* Os dados chegaram: a próxima falha começa a contar do zero */
  useEffect(() => {
    if (!falha && !carregando) setContagem((c) => (c.vezes ? { ...c, vezes: 0 } : c));
  }, [falha, carregando]);

  return { falha, tentando: carregando, tentar, botao, titulo, repetidas: contagem.caminho === caminho ? contagem.vezes : 0 };
}
/* fim de useNovaTentativa.ts */
