/*
 * Home · Vitrine: destaque + catálogo com busca, filtros, ordenação e
 * paginação guardados na URL (links compartilháveis).
 */
import { useEffect, useLayoutEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { CONEXOES, TIPOS, type Pagina, type Produto } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useNovaTentativa } from "../hooks/useNovaTentativa";
import ProductCard from "../components/ProductCard";
import Headset, { DESTAQUE_SLUG } from "../components/Headset";
import { Carregando, TentarDeNovo, Vazio } from "../components/ui";

/* Página inicial. */
export default function Home() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const caminho = `/products${query ? `?${query}` : ""}`;
  const busca = useApi<Pagina<Produto>>(caminho);
  const { dados, carregando } = busca;
  const { falha, titulo, ...tentativa } = useNovaTentativa(busca, caminho);
  const destaque = useApi<{ product: Produto }>(`/products/${DESTAQUE_SLUG}`);
  const levar = useRef<ScrollBehavior | null>(null);
  /* A página não é filtro: nela o destaque some, mas não há o que limpar (#117) */
  const filtrando = ["q", "type", "connection", "sort"].some((k) => params.has(k));
  const comDestaque = !filtrando && !params.has("page");

  useEffect(() => {
    document.title = params.get("q") ? `Busca: ${params.get("q")} · Headset Store` : "Headset Store · headphones, fones gamer e in-ear";
  }, [params]);

  /* Altera um filtro (e volta para a página 1). */
  const filtrar = (chave: string, valor: string) => {
    const p = new URLSearchParams(params);
    if (valor) p.set(chave, valor);
    else p.delete(chave);
    if (chave !== "page") p.delete("page");
    levar.current = chave === "page" ? "smooth" : null;
    setParams(p);
  };
  const limpar = () => {
    levar.current = "instant";
    setParams({});
  };

  /* O botão da página fica lá embaixo, e o de limpar some: o foco vai ao título, e o próximo Tab segue dali. Só depois que a tela muda,
     porque o destaque aparece ou some acima dele. Ao limpar, o destaque volta e empurraria o título para fora da tela: a página acompanha sem
     animação, antes da pintura, e o título não sai do lugar (#106) */
  useLayoutEffect(() => {
    const behavior = levar.current;
    levar.current = null;
    if (!behavior) return;
    titulo.current?.focus({ preventScroll: true });
    titulo.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : behavior });
  }, [query, titulo]);

  return (
    <>
      {comDestaque && !destaque.erro && <Headset produto={destaque.dados?.product ?? null} />}
      <section aria-labelledby="catalogo-titulo" className="mt-4">
        <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-3">
          <h2 id="catalogo-titulo" ref={titulo} className="h3 mb-0" tabIndex={-1}>
            {params.get("q") ? <>Resultados para “{params.get("q")}”</> : "Headphones"}
          </h2>
          <form className="filtros d-flex flex-wrap gap-2" aria-label="Filtros do catálogo" onSubmit={(e) => e.preventDefault()}>
            <div>
              <label htmlFor="f-tipo" className="form-label small mb-0">Tipo</label>
              <select id="f-tipo" className="form-select form-select-sm" value={params.get("type") ?? ""} onChange={(e) => filtrar("type", e.target.value)}>
                <option value="">Todos</option>
                {Object.entries(TIPOS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-conexao" className="form-label small mb-0">Conexão</label>
              <select id="f-conexao" className="form-select form-select-sm" value={params.get("connection") ?? ""} onChange={(e) => filtrar("connection", e.target.value)}>
                <option value="">Todas</option>
                {Object.entries(CONEXOES).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-ordem" className="form-label small mb-0">Ordenar</label>
              <select id="f-ordem" className="form-select form-select-sm" value={params.get("sort") ?? "relevancia"} onChange={(e) => filtrar("sort", e.target.value === "relevancia" ? "" : e.target.value)}>
                <option value="relevancia">Relevância</option>
                <option value="menor-preco">Menor preço</option>
                <option value="maior-preco">Maior preço</option>
                <option value="novidades">Novidades</option>
              </select>
            </div>
            {filtrando && <button type="button" className="btn btn-link btn-sm align-self-end" onClick={limpar}>Limpar filtros</button>}
          </form>
        </div>

        <p className="visually-hidden" role="status">{dados && !falha ? `${dados.total} ${dados.total === 1 ? "produto encontrado" : "produtos encontrados"}` : ""}</p>
        {carregando && !dados && !falha && <Carregando texto="Carregando headphones…" />}
        {falha && <Vazio titulo="Não foi possível carregar o catálogo" texto={falha.message} acao={<TentarDeNovo {...tentativa} />} />}
        {dados && !falha && dados.items.length === 0 && <Vazio titulo={dados.total > 0 ? "Esta página não existe" : "Nenhum headphone encontrado"} texto={dados.total > 0 ? "O catálogo tem menos páginas." : filtrando ? "Tente outra palavra ou remova algum filtro." : "A loja ainda não tem produtos."} acao={(filtrando || dados.total > 0) && <button className="btn btn-primary" onClick={limpar}>{filtrando ? "Limpar filtros" : "Ir à primeira página"}</button>} />}
        {dados && !falha && dados.items.length > 0 && (
          <div className="vitrine-lista">
            <p className="text-body-secondary small">{dados.total} {dados.total === 1 ? "produto" : "produtos"}</p>
            <ul className={`row row-cols-2 row-cols-md-3 row-cols-lg-4 g-3 list-unstyled ${carregando ? "opacity-50" : ""}`} aria-busy={carregando}>
              {dados.items.map((p) => <li key={p.id} className="col"><ProductCard produto={p} /></li>)}
            </ul>
            {dados.pages > 1 && (
              <nav aria-label="Páginas do catálogo" className="mt-4">
                <ul className="pagination paginacao-vitrine justify-content-center">
                  {Array.from({ length: dados.pages }, (_, i) => i + 1).map((n) => (
                    <li key={n} className={`page-item ${n === dados.page ? "active" : ""}`}>
                      <button type="button" className="page-link" aria-current={n === dados.page ? "page" : undefined} onClick={() => filtrar("page", n === 1 ? "" : String(n))}>{n}</button>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        )}
      </section>
    </>
  );
}
/* fim de Home */
