/*
 * Pedidos · Histórico de compras do cliente e detalhe de um pedido,
 * com "Comprar de novo".
 */
import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Pedido } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useNovaTentativa } from "../hooks/useNovaTentativa";
import { data, moeda, STATUS } from "../lib/format";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { Carregando, Vazio } from "../components/ui";

/* Botão que recoloca os itens ativos do pedido no carrinho. */
function ComprarDeNovo({ pedido }: { pedido: Pedido }) {
  const { adicionar } = useCart();
  const avisar = useToast();
  const navegar = useNavigate();
  const ativos = pedido.items.filter((i) => i.product?.active);
  return (
    <button type="button" className="btn btn-outline-primary btn-sm comprar-de-novo" disabled={!ativos.length} onClick={() => {
      const voltaram = ativos.filter((i) => adicionar({ id: i.productId, name: i.name, slug: i.product!.slug, imageUrl: i.product!.imageUrl, priceCents: i.unitPriceCents, stock: i.product!.stock, color: i.product!.color }, i.quantity) > 0).length;
      if (!voltaram) return avisar("Os itens deste pedido estão esgotados no momento.", "erro");
      avisar(`${voltaram} ${voltaram === 1 ? "item voltou" : "itens voltaram"} para o carrinho. Preços e estoque serão atualizados.`);
      navegar("/carrinho");
    }}>Comprar de novo</button>
  );
}

/* Enquanto tenta, o botão fica na tela com aria-disabled: o atributo disabled tiraria o foco dele, e a cor
   de desativado deixaria o "Carregando…" difícil de ler (#78). */
function TentarDeNovo({ tentando, tentar, botao }: Pick<ReturnType<typeof useNovaTentativa>, "tentando" | "tentar" | "botao">) {
  return (
    <button type="button" ref={botao} className="btn btn-primary" aria-disabled={tentando} onClick={tentar}>
      {tentando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
      {tentando ? "Carregando…" : "Tentar de novo"}
    </button>
  );
}

/* Lista de pedidos. */
export function Pedidos() {
  const busca = useApi<{ orders: Pedido[] }>("/orders");
  const { dados, carregando } = busca;
  const { falha, titulo, ...tentativa } = useNovaTentativa(busca, "/orders");
  useEffect(() => {
    document.title = "Meus pedidos · Headset Store";
  }, []);
  if (falha) return <Vazio titulo="Não foi possível carregar seus pedidos" texto={falha.message} acao={<TentarDeNovo {...tentativa} />} />;
  if (carregando) return <Carregando texto="Carregando seus pedidos…" />;
  if (!dados?.orders.length) return <Vazio tituloRef={titulo} titulo="Você ainda não fez pedidos" acao={<Link to="/" className="btn btn-primary">Ver catálogo</Link>} />;
  return (
    <section aria-labelledby="pedidos-titulo">
      <h1 id="pedidos-titulo" className="h3 mb-3" ref={titulo} tabIndex={-1}>Meus pedidos</h1>
      <ul className="list-unstyled d-grid gap-3">
        {dados.orders.map((o) => (
          <li key={o.id} className="card pedido-card">
            <div className="card-body d-flex flex-wrap gap-3 align-items-center">
              <div className="d-flex">{o.items.slice(0, 3).map((i) => <img key={i.id} src={i.product?.imageUrl} alt="" width={48} height={48} className="pedido-card__mini" loading="lazy" />)}</div>
              <div className="flex-grow-1">
                <h2 className="h6 mb-1"><Link to={`/pedidos/${o.id}`}>Pedido #{o.id}</Link></h2>
                <p className="small text-body-secondary mb-0">{data(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} {o.items.length === 1 && o.items[0].quantity === 1 ? "item" : "itens"}</p>
              </div>
              <span className={`badge text-bg-${STATUS[o.status].cor}`}>{STATUS[o.status].rotulo}</span>
              <strong>{moeda(o.totalCents)}</strong>
              <ComprarDeNovo pedido={o} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* Detalhe de um pedido. */
export function PedidoDetalhe() {
  const { id } = useParams();
  const busca = useApi<{ order: Pedido }>(`/orders/${id}`);
  const { dados, carregando } = busca;
  const { falha, titulo, ...tentativa } = useNovaTentativa(busca, `/orders/${id}`);
  const o = dados?.order;
  useEffect(() => {
    document.title = `Pedido #${id} · Headset Store`;
  }, [id]);
  if (carregando && !falha) return <Carregando texto="Carregando pedido…" />;
  if (falha?.status === 404) return <Vazio tituloRef={titulo} titulo="Pedido não encontrado" texto="Confira o número em Meus pedidos." acao={<Link to="/pedidos" className="btn btn-primary">Meus pedidos</Link>} />;
  /* Sem conexão ou com erro na API, o pedido pode existir: a tela não diz que ele sumiu (#75) */
  if (falha || !o) return (
    <Vazio titulo="Não foi possível carregar o pedido" texto={falha?.message} acao={
      <div className="d-flex flex-wrap justify-content-center gap-2">
        <TentarDeNovo {...tentativa} />
        <Link to="/pedidos" className="btn btn-outline-primary">Meus pedidos</Link>
      </div>
    } />
  );
  return (
    <section aria-labelledby="pedido-titulo">
      <Link to="/pedidos" className="d-inline-block mb-2">← Meus pedidos</Link>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 id="pedido-titulo" className="h3 mb-0" ref={titulo} tabIndex={-1}>Pedido #{o.id}</h1>
        <span className={`badge fs-6 text-bg-${STATUS[o.status].cor}`}>{STATUS[o.status].rotulo}</span>
      </div>
      <p className="text-body-secondary">Feito em {data(o.createdAt)}</p>
      <div className="row g-4">
        <div className="col-lg-8">
          <div className="card"><div className="card-body">
            <h2 className="h5">Itens</h2>
            <ul className="list-unstyled lista-carrinho mb-0">
              {o.items.map((i) => (
                <li key={i.id} className="lista-carrinho__item">
                  <img src={i.product?.imageUrl} alt="" width={64} height={64} loading="lazy" />
                  <div className="flex-grow-1">
                    {i.product?.active ? <Link to={`/produto/${i.product.slug}`}>{i.name}</Link> : <span>{i.name} <span className="badge text-bg-secondary">indisponível</span></span>}
                    <div className="small text-body-secondary">{i.quantity} × {moeda(i.unitPriceCents)}</div>
                  </div>
                  <strong>{moeda(i.totalCents)}</strong>
                </li>
              ))}
            </ul>
          </div></div>
        </div>
        <div className="col-lg-4 d-grid gap-3 align-content-start">
          <div className="card"><div className="card-body">
            <h2 className="h6">Pagamento</h2>
            <dl className="resumo mb-2">
              <div><dt>Subtotal</dt><dd>{moeda(o.subtotalCents)}</dd></div>
              <div><dt>Frete</dt><dd>{o.shippingCents ? moeda(o.shippingCents) : "Grátis"}</dd></div>
              <div className="resumo__total"><dt>Total</dt><dd>{moeda(o.totalCents)}</dd></div>
            </dl>
            <p className="small mb-0">Cartão final {o.cardLast4}</p>
          </div></div>
          <div className="card"><div className="card-body">
            <h2 className="h6">Entrega</h2>
            <address className="small mb-0">{o.customerName}<br />{o.street}, {o.number} · {o.district}<br />{o.city}/{o.state} · CEP {o.cep.replace(/(\d{5})(\d{3})/, "$1-$2")}</address>
          </div></div>
          <ComprarDeNovo pedido={o} />
        </div>
      </div>
    </section>
  );
}
/* fim de Pedidos */
