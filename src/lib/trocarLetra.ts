/*
 * trocarLetra.ts · Põe a letra da loja no cabeçalho e no destaque sem tirar o catálogo do lugar (#122, #129). As palavras têm outra
 * largura na Poppins, e uma linha pode sobrar ou faltar. A letra reserva depende do que cada aparelho tem instalado: em vez de contar
 * com ela, a altura de antes é mantida com um ajuste no espaço entre as letras, na mesma passada, antes de a tela ser desenhada.
 * Se nenhum ajuste serve, o bloco fica com a letra que já estava na tela: o catálogo não anda em nenhum aparelho.
 */
const BLOCOS = ["topo", "destaque"] as const;
const PASSO = 0.005; // em
/* Em em; mais que isso já se percebe na leitura. Letras apertadas cansam mais, sobretudo com a letra grande e para quem tem dislexia */
const AFASTAR = 0.04;
const APERTAR = 0.02;

const altura = (bloco: string) => document.querySelector(`#root .${bloco}`)?.getBoundingClientRect().height ?? 0;

/* Os ajustes ficam no <html>: valem também quando o React troca o molde do destaque pelo produto */
function ajustar(bloco: string, antes: number) {
  const { style } = document.documentElement;
  const igual = () => Math.abs(altura(bloco) - antes) <= 1;
  if (!antes || igual()) return;
  for (let espaco = PASSO; espaco <= AFASTAR; espaco += PASSO)
    for (const sinal of [-1, 1]) {
      if (sinal < 0 && espaco > APERTAR) continue;
      style.setProperty(`--espaco-${bloco}`, `${(sinal * espaco).toFixed(3)}em`);
      if (igual()) return;
    }
  /* Nenhum ajuste serviu: se o texto encolheu, o lugar fica reservado; se cresceu, a letra deste bloco não troca agora */
  style.removeProperty(`--espaco-${bloco}`);
  if (altura(bloco) < antes) style.setProperty(`--altura-${bloco}`, `${antes}px`);
  else document.documentElement.dataset.manter = `${document.documentElement.dataset.manter ?? ""} ${bloco}`.trim();
}

/* Tira os ajustes, e a letra da loja vale em tudo: em outra página ou outra largura, as linhas são outras */
export function soltarLetra() {
  const { dataset, style } = document.documentElement;
  for (const bloco of BLOCOS) for (const nome of ["espaco", "altura"]) style.removeProperty(`--${nome}-${bloco}`);
  delete dataset.manter;
}

export function trocarLetra() {
  const antes = BLOCOS.map(altura);
  document.documentElement.dataset.letra = "pronta";
  BLOCOS.forEach((bloco, i) => ajustar(bloco, antes[i]));

  /* No celular, a altura da janela muda sozinha ao rolar, e não conta */
  const largura = window.innerWidth;
  const conferir = () => {
    if (window.innerWidth === largura) return;
    soltarLetra();
    window.removeEventListener("resize", conferir);
  };
  window.addEventListener("resize", conferir);
}
/* fim de trocarLetra.ts */
