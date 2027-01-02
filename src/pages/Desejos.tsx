/*
 * Desejos · Lista de desejos com "Mover para o carrinho" e remoção. Ao abrir,
 * confere na API o preço e o estoque do que ficou guardado no navegador.
 */
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { api, type Cotacao } from "../api/client";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useFocoAoEsvaziar, useFocoAoRemover } from "../hooks/useFocoAoRemover";
import { moeda } from "../lib/format";
import { Vazio } from "../components/ui";
import { avisoDoDesejo, VARIOS } from "../lib/avisos";

/* Página da lista de desejos. */
export default function Desejos() {
  const { desejos, alternarDesejo, adicionar, atualizarDesejos } = useCart();
  const avisar = useToast();
  const [desatualizado, setDesatualizado] = useState(false);
  const { lista, marcar, semRepetir } = useFocoAoRemover(desejos.length);
  const tituloVazio = useFocoAoEsvaziar(desejos.length);
  const chave = desejos.map((d) => d.id).join(",");

  useEffect(() => {
    document.title = "Lista de desejos · Headset Store";
  }, []);

  /* A cotação aceita até 50 itens por vez */
  useEffect(() => {
    if (!chave) return;
    let ativo = true;
    const ids = chave.split(",").map(Number).slice(0, 50);
    api<Cotacao>("/cart/quote", { method: "POST", json: { items: ids.map((productId) => ({ productId, quantity: 1 })) } })
      .then((c) => {
        if (!ativo) return;
        setDesatualizado(false);
        atualizarDesejos(c.linhas.flatMap((l) => (l.product ? [{ id: l.productId, priceCents: l.product.priceCents, stock: l.product.active ? l.product.stock : 0 }] : [])));
      })
      .catch(() => ativo && setDesatualizado(true));
    return () => {
      ativo = false;
    };
  }, [chave, atualizarDesejos]);

  if (!desejos.length) return <Vazio tituloRef={tituloVazio} titulo="Sua lista de desejos está vazia" texto="Toque no coração de um produto para guardá-lo aqui." acao={<Link to="/" className="btn btn-primary">Ver catálogo</Link>} />;

  return (
    <section aria-labelledby="desejos-titulo">
      <h1 id="desejos-titulo" className="h3 mb-3">Lista de desejos</h1>
      <p className="small text-body-secondary" role="status">{desatualizado ? "Não foi possível conferir os preços agora. Os valores são os da última visita." : ""}</p>
      <div className="card"><ul ref={lista} className="list-unstyled card-body lista-carrinho lista-desejos mb-0">
        {desejos.map((p) => (
          <li key={p.id} className="lista-carrinho__item">
            <img src={p.imageUrl} alt="" width={72} height={72} loading="lazy" />
            <div className="flex-grow-1">
              <Link to={`/produto/${p.slug}`} className="fw-semibold">{p.name}</Link>
              <div className="small text-body-secondary">{p.color} · {moeda(p.priceCents)}</div>
            </div>
            <div className="d-flex flex-wrap gap-2 justify-content-end">
              <button type="button" className="btn btn-primary btn-sm" data-acao="mover" onKeyDown={semRepetir} disabled={p.stock <= 0} onClick={(e) => { const q = adicionar(p); if (q) { marcar(e.currentTarget); alternarDesejo(p); } avisar(q ? `${p.name} movido para o carrinho.` : "Sem estoque no momento.", q ? "sucesso" : "erro", q ? { item: p.id, varios: VARIOS.movidos } : undefined); }}>
                {p.stock <= 0 ? "Esgotado" : "Mover para o carrinho"}
              </button>
              <button type="button" className="btn btn-outline-danger btn-sm" data-acao="remover" onKeyDown={semRepetir} onClick={(e) => { marcar(e.currentTarget); alternarDesejo(p); avisar(...avisoDoDesejo(false, p.id)); }} aria-label={`Remover ${p.name} da lista de desejos`}>Remover</button>
            </div>
          </li>
        ))}
      </ul></div>
    </section>
  );
}
/* fim de Desejos */
