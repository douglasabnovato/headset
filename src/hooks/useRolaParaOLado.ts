/*
 * useRolaParaOLado · Diz se uma caixa tem conteúdo mais largo do que ela. A resposta muda com a janela, a letra e os dados.
 */
import { useEffect, useState } from "react";

export function useRolaParaOLado() {
  const [caixa, setCaixa] = useState<HTMLElement | null>(null);
  const [rola, setRola] = useState(false);
  useEffect(() => {
    if (!caixa) return;
    const medir = () => setRola(caixa.scrollWidth - caixa.clientWidth > 1);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(caixa);
    for (const filho of caixa.children) observador.observe(filho);
    return () => observador.disconnect();
  }, [caixa]);
  return [setCaixa, rola] as const;
}
/* fim de useRolaParaOLado */
