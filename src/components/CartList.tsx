/*
 * CartList · Lista de itens do carrinho com quantidade, remoção e avisos
 * de estoque vindos da cotação. Usada no carrinho e no checkout.
 */
import { Link } from "react-router-dom";
import type { Cotacao } from "../api/client";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useFocoAoRemover } from "../hooks/useFocoAoRemover";
import { moeda, moedaQueQuebra } from "../lib/format";
import { Quantidade } from "./ui";
import { VARIOS } from "../lib/avisos";

/* Itens do carrinho. */
export default function CartList({ cotacao, compacta = false }: { cotacao: Cotacao | null; compacta?: boolean }) {
  const { itens, alterar, remover } = useCart();
  const avisar = useToast();
  const { lista, marcar, semRepetir } = useFocoAoRemover(itens.length);
  return (
    <ul ref={lista} className="lista-carrinho list-unstyled mb-0">
      {itens.map(({ produto: p, quantidade }) => {
        const linha = cotacao?.linhas.find((l) => l.productId === p.id);
        const problema = linha?.problema;
        return (
          <li key={p.id} className={`lista-carrinho__item ${problema ? "com-problema" : ""}`}>
            <img src={p.imageUrl} alt="" width={compacta ? 56 : 88} height={compacta ? 56 : 88} loading="lazy" />
            <div className="lista-carrinho__info flex-grow-1">
              <Link to={`/produto/${p.slug}`} className="fw-semibold">{p.name}</Link>
              <div className="small text-body-secondary">{p.color} · {moeda(p.priceCents)} cada</div>
              {problema === "indisponivel" && <div className="small text-danger" role="alert">Produto indisponível. Remova para continuar.</div>}
              {problema === "estoque" && <div className="small text-danger" role="alert">{linha?.product?.stock ? `Só temos ${linha.product.stock} em estoque. Ajuste a quantidade.` : "Esgotado no momento. Remova para continuar."}</div>}
              <div className="lista-carrinho__acoes d-flex align-items-center mt-2">
                <Quantidade valor={quantidade} max={Math.max(quantidade, p.stock)} onChange={(n) => alterar(p.id, n)} rotulo={p.name} />
                <button type="button" className="btn btn-link btn-sm text-danger lista-carrinho__remover" data-acao="remover" onKeyDown={semRepetir} onClick={(e) => { marcar(e.currentTarget); remover(p.id); avisar(`${p.name} removido do carrinho.`, "info", { item: p.id, varios: VARIOS.foraDoCarrinho }); }} aria-label={`Remover ${p.name} ${p.color} do carrinho`}>Remover</button>
              </div>
            </div>
            {/* O rótulo oculto diz ao leitor de tela o que é esse valor; na tela, a posição explica (#51) */}
            <strong className="lista-carrinho__preco"><span className="visually-hidden">Total do item: </span>{moedaQueQuebra(p.priceCents * quantidade)}</strong>
          </li>
        );
      })}
    </ul>
  );
}

/* Resumo de valores (subtotal, frete e total). Os avisos ficam fora do <dl>, que só aceita dt e dd. */
export function Resumo({ cotacao, carregando }: { cotacao: Cotacao | null; carregando: boolean }) {
  return (
    <>
      <dl className="resumo mb-0" aria-busy={carregando}>
        <div><dt>Subtotal</dt><dd>{cotacao ? moedaQueQuebra(cotacao.subtotalCents) : "—"}</dd></div>
        <div><dt>Frete</dt><dd>{cotacao ? (cotacao.shippingCents ? moedaQueQuebra(cotacao.shippingCents) : "Grátis") : "—"}</dd></div>
        <div className="resumo__total"><dt>Total</dt><dd>{cotacao ? moedaQueQuebra(cotacao.totalCents) : "—"}</dd></div>
      </dl>
      {cotacao && cotacao.shippingCents > 0 && <p className="small text-body-secondary mt-2 mb-0">Faltam {moeda(29900 - cotacao.subtotalCents)} para frete grátis.</p>}
      {/* Região viva sempre montada, só com o texto trocado: o leitor de tela anuncia a mudança (#36) */}
      <p className={`small mb-0 ${carregando ? "mt-2" : ""}`} role="status">{carregando && <><span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />Atualizando preços…</>}</p>
    </>
  );
}
/* fim de CartList */
