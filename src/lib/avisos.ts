/*
 * avisos.ts · O texto de cada aviso quando a mesma ação se repete em produtos diferentes: a loja mostra um só, com a conta.
 */
export const VARIOS = {
  noCarrinho: (n: number) => `${n} produtos adicionados ao carrinho.`,
  foraDoCarrinho: (n: number) => `${n} produtos removidos do carrinho.`,
  movidos: (n: number) => `${n} produtos movidos para o carrinho.`,
  nosDesejos: (n: number) => `${n} produtos adicionados à lista de desejos.`,
  foraDosDesejos: (n: number) => `${n} produtos removidos da lista de desejos.`,
};

/* O aviso do coração, na vitrine, no destaque e na página do produto */
export const avisoDoDesejo = (entrou: boolean, item: number) =>
  [entrou ? "Adicionado à lista de desejos." : "Removido da lista de desejos.", "info", { item, varios: entrou ? VARIOS.nosDesejos : VARIOS.foraDosDesejos }] as const;
/* fim de avisos.ts */
