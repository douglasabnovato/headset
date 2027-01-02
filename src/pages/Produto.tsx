/*
 * Produto · Página de detalhe com preço de/por, estoque, quantidade,
 * carrinho e lista de desejos; 404 amigável para produto inexistente.
 */
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CONEXOES, TIPOS, type Produto as P } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useNovaTentativa } from "../hooks/useNovaTentativa";
import { moedaQueQuebra } from "../lib/format";
import { retrato, useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { Carregando, Quantidade, TentarDeNovo, Vazio } from "../components/ui";
import { avisoDoDesejo, VARIOS } from "../lib/avisos";

/* Página do produto. */
export default function Produto() {
  const { slug } = useParams();
  const caminho = `/products/${slug}`;
  const busca = useApi<{ product: P }>(caminho);
  const { dados, carregando } = busca;
  const { falha, titulo, ...tentativa } = useNovaTentativa(busca, caminho);
  const { adicionar, alternarDesejo, ehDesejo, itens } = useCart();
  const avisar = useToast();
  const [qtd, setQtd] = useState(1);
  const p = dados?.product;

  useEffect(() => {
    if (p) document.title = `${p.name} ${p.color} · Headset Store`;
  }, [p]);

  if (carregando && !falha) return <ProdutoCarregando />;
  if (falha?.status === 404) return <Vazio tituloRef={titulo} titulo="Produto não encontrado" texto={falha.message} acao={<Link to="/" className="btn btn-primary">Ver catálogo</Link>} />;
  /* Sem conexão ou com erro na API, o produto pode existir: dá para tentar de novo daqui (#104) */
  if (falha || !p) return (
    <Vazio titulo="Não foi possível carregar o produto" texto={falha?.message} acao={
      <div className="d-flex flex-wrap justify-content-center gap-2">
        <TentarDeNovo {...tentativa} />
        <Link to="/" className="btn btn-outline-primary">Ver catálogo</Link>
      </div>
    } />
  );

  const noCarrinho = itens.find((i) => i.produto.id === p.id)?.quantidade ?? 0;
  const disponivel = Math.max(0, p.stock - noCarrinho);
  const desejo = ehDesejo(p.id);

  return (
    <article className="produto row g-4 align-items-start">
      <nav aria-label="Trilha" className="col-12">
        <ol className="breadcrumb mb-0">
          <li className="breadcrumb-item"><Link to="/">Início</Link></li>
          <li className="breadcrumb-item"><Link to={`/?type=${p.type}`}>{TIPOS[p.type]}</Link></li>
          <li className="breadcrumb-item active" aria-current="page">{p.name}</li>
        </ol>
      </nav>
      <div className="col-md-6">
        <div className="produto__imagem"><img src={p.imageUrl} alt={`${p.name} na cor ${p.color}`} width={400} height={400} /></div>
      </div>
      <div className="col-md-6">
        <p className="produto-card__meta">{TIPOS[p.type]} · {CONEXOES[p.connection]}</p>
        <h1 className="h2" ref={titulo} tabIndex={-1}>{p.name}</h1>
        <p className="text-body-secondary">Cor: {p.color}</p>
        {p.compareAtCents && <p className="preco-de mb-0"><span className="visually-hidden">De </span>{moedaQueQuebra(p.compareAtCents)}</p>}
        <p className="display-6 fw-bold mb-1"><span className="visually-hidden">Por </span>{moedaQueQuebra(p.priceCents)}</p>
        <p className="small text-body-secondary">No cartão, com pagamento simulado {p.priceCents >= 29900 && <span className="badge badge-frete ms-1">Frete grátis</span>}</p>
        <p>{p.description}</p>
        <p className="estoque">
          <span className={`estoque__bola ${p.stock <= 0 ? "estoque__bola--zero" : ""}`} aria-hidden="true" />
          {p.stock <= 0 ? "Esgotado" : p.stock === 1 ? "Última unidade" : p.stock < 5 ? `Últimas ${p.stock} unidades` : "Em estoque"}
          {noCarrinho > 0 && ` · ${noCarrinho} no seu carrinho`}
        </p>
        {p.stock > 0 && (
          <div className="d-flex flex-wrap gap-2 align-items-center my-3">
            <Quantidade valor={Math.min(qtd, Math.max(1, disponivel))} max={Math.max(1, disponivel)} onChange={setQtd} rotulo={p.name} />
            <button type="button" className="btn btn-game" disabled={disponivel <= 0} onClick={() => { const q = adicionar(retrato(p), qtd); avisar(`${p.name} no carrinho (${q}).`, "sucesso", { item: p.id, varios: VARIOS.noCarrinho }); setQtd(1); }}>
              {disponivel <= 0 ? "Limite de estoque no carrinho" : "Adicionar ao carrinho"}
            </button>
          </div>
        )}
        <button type="button" className="btn btn-outline-primary produto__desejo" aria-pressed={desejo} onClick={() => avisar(...avisoDoDesejo(alternarDesejo(retrato(p)), p.id))}>
          {desejo ? "♥ Na lista de desejos" : "♡ Adicionar à lista de desejos"}
        </button>
      </div>
    </article>
  );
}
/* Carregamento com a mesma grade da página: a imagem (quadrada) e a coluna de texto já ocupam o espaço, e o conteúdo não empurra a tela (#32). */
function ProdutoCarregando() {
  return (
    <div className="produto row g-4 align-items-start">
      <div className="col-12" aria-hidden="true"><div className="esqueleto esqueleto--trilha" /></div>
      <div className="col-md-6" aria-hidden="true">
        <div className="produto__imagem"><div className="esqueleto esqueleto--imagem" /></div>
      </div>
      <div className="col-md-6 produto__texto-carregando">
        <Carregando texto="Carregando produto…" />
      </div>
    </div>
  );
}
/* fim de Produto */
