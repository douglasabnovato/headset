/*
 * trocarLetra.ts · Põe a letra da loja no cabeçalho e no destaque sem tirar o catálogo do lugar (#122, #129). As palavras têm outra
 * largura na Poppins, e uma linha pode sobrar ou faltar. A letra reserva depende do que cada aparelho tem instalado: em vez de contar
 * com ela, a altura de antes é mantida com um ajuste no espaço entre as letras, na mesma passada, antes de a tela ser desenhada.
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
  /* Nenhum ajuste serviu: se o texto encolheu, o lugar fica reservado */
  style.removeProperty(`--espaco-${bloco}`);
  if (altura(bloco) < antes) style.setProperty(`--altura-${bloco}`, `${antes}px`);
}

export function trocarLetra() {
  const { dataset, style } = document.documentElement;
  const antes = BLOCOS.map(altura);
  dataset.letra = "pronta";
  BLOCOS.forEach((bloco, i) => ajustar(bloco, antes[i]));

  /* Em outra largura, as linhas são outras: o ajuste não vale mais. No celular, a altura da janela muda sozinha ao rolar, e não conta */
  const largura = window.innerWidth;
  const limpar = () => {
    if (window.innerWidth === largura) return;
    for (const bloco of BLOCOS) for (const nome of ["espaco", "altura"]) style.removeProperty(`--${nome}-${bloco}`);
    window.removeEventListener("resize", limpar);
  };
  window.addEventListener("resize", limpar);
}
/* fim de trocarLetra.ts */
