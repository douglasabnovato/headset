/*
 * avisos.ts · As ações que se repetem em produtos diferentes: a loja mostra um aviso só, com a conta. `assuntos` diz o que a ação muda:
 * a última em cada produto vale, e tira o produto dos avisos antigos do mesmo assunto.
 */
export type Acao = { assuntos: ("carrinho" | "desejos")[]; varios: (quantos: number) => string };

export const ACOES = {
  noCarrinho: { assuntos: ["carrinho"], varios: (n) => `${n} produtos adicionados ao carrinho.` },
  foraDoCarrinho: { assuntos: ["carrinho"], varios: (n) => `${n} produtos removidos do carrinho.` },
  movidos: { assuntos: ["carrinho", "desejos"], varios: (n) => `${n} produtos movidos para o carrinho.` },
  nosDesejos: { assuntos: ["desejos"], varios: (n) => `${n} produtos adicionados à lista de desejos.` },
  foraDosDesejos: { assuntos: ["desejos"], varios: (n) => `${n} produtos removidos da lista de desejos.` },
} satisfies Record<string, Acao>;

/* O aviso do coração, na vitrine, no destaque e na página do produto */
export const avisoDoDesejo = (entrou: boolean, item: number) =>
  [entrou ? "Adicionado à lista de desejos." : "Removido da lista de desejos.", "info", { item, acao: entrou ? ACOES.nosDesejos : ACOES.foraDosDesejos }] as const;
/* fim de avisos.ts */
