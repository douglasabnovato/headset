/*
 * ui.tsx · Peças pequenas de interface: carregando, estado vazio, campo de
 * formulário com erro acessível, seletor de quantidade e rota protegida.
 */
import { useId, useState, type InputHTMLAttributes, type ReactNode, type RefObject } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { useNovaTentativa } from "../hooks/useNovaTentativa";

/* Indicador de carregamento anunciado ao leitor de tela. */
export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return (
    <div className="carregando" role="status">
      <span className="spinner-border spinner-border-sm" aria-hidden="true" /> <span>{texto}</span>
    </div>
  );
}

/* Estado vazio com ação opcional. Com `tituloRef`, o título pode receber o foco. */
export function Vazio({ titulo, texto, acao, tituloRef }: { titulo: string; texto?: string; acao?: ReactNode; tituloRef?: RefObject<HTMLHeadingElement | null> }) {
  return (
    <div className="vazio" role="status">
      <span className="vazio__icone" aria-hidden="true">🎧</span>
      <h2 className="h5" ref={tituloRef} tabIndex={tituloRef && -1}>{titulo}</h2>
      {texto && <p className="text-body-secondary">{texto}</p>}
      {acao}
    </div>
  );
}

/* Enquanto tenta, o botão fica na tela com aria-disabled: o atributo disabled tiraria o foco dele, e a cor
   de desativado deixaria o "Carregando…" difícil de ler (#78). Os dois textos ocupam o mesmo lugar, e só um aparece
   e é lido: a largura é a do maior, com qualquer fonte ou tamanho de letra (#84).
   Se a nova tentativa também falha, uma linha diz isso e muda a cada vez, para o leitor de tela ler de novo. As telas põem o
   botão dentro de um aviso (role status ou alert) que já está na tela (#115). */
export function TentarDeNovo({ tentando, tentar, botao, repetidas, cor = "btn-primary" }: Pick<ReturnType<typeof useNovaTentativa>, "tentando" | "tentar" | "botao" | "repetidas"> & { cor?: string }) {
  return (
    <>
      <button type="button" ref={botao} className={`btn ${cor} tentar-de-novo`} aria-disabled={tentando} onClick={tentar}>
        <span aria-hidden={tentando}>Tentar de novo</span>
        <span aria-hidden={!tentando}><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />Carregando…</span>
      </button>
      {repetidas > 0 && <p className="tentar-de-novo__aviso small">{repetidas === 1 ? "Tentamos de novo" : `Tentamos mais ${repetidas} vezes`} e ainda não deu. Espere um pouco antes de tentar outra vez.</p>}
    </>
  );
}

type CampoProps = InputHTMLAttributes<HTMLInputElement> & { rotulo: string; erro?: string; ajuda?: string; carregando?: boolean; nome: string; aviso?: string };

/* Campo com rótulo, ajuda e mensagem de erro ligadas por aria-describedby. `aviso` é o id de um texto de fora que também o descreve. */
export function Campo({ rotulo, erro, ajuda, carregando, nome, aviso, className = "", ...resto }: CampoProps) {
  const id = useId();
  const idErro = `${id}-erro`;
  const idAjuda = `${id}-ajuda`;
  return (
    <div className={`campo ${className}`}>
      <label htmlFor={id} className="form-label">{rotulo}</label>
      <div className="position-relative">
        <input id={id} name={nome} className={`form-control ${erro ? "is-invalid" : ""}`} aria-invalid={!!erro} aria-describedby={[aviso ?? "", erro ? idErro : "", ajuda ? idAjuda : ""].filter(Boolean).join(" ") || undefined} aria-busy={carregando || undefined} {...resto} />
        {carregando && <span className="spinner-border spinner-border-sm campo__giro" role="status"><span className="visually-hidden">Buscando…</span></span>}
      </div>
      {ajuda && !erro && <div id={idAjuda} className="form-text">{ajuda}</div>}
      {erro && <div id={idErro} className="invalid-feedback d-block">{erro}</div>}
    </div>
  );
}

/* Seletor de quantidade com limites. */
export function Quantidade({ valor, max, onChange, rotulo }: { valor: number; max: number; onChange: (n: number) => void; rotulo: string }) {
  const id = useId();
  /* Enquanto a pessoa digita, o campo guarda o texto dela, até vazio; ao sair ou no Enter, volta a valer a quantidade aceita */
  const [rascunho, setRascunho] = useState<string | null>(null);
  const digitar = (texto: string) => {
    setRascunho(texto);
    const n = Number(texto);
    if (texto && Number.isInteger(n) && n >= 1 && n <= max) onChange(n);
  };
  const concluir = () => {
    if (rascunho && Number(rascunho) > max) onChange(max);
    setRascunho(null);
  };
  return (
    <div className="quantidade input-group input-group-sm" role="group" aria-label={`Quantidade de ${rotulo}`}>
      <button type="button" className="btn btn-outline-secondary" onClick={() => onChange(valor - 1)} disabled={valor <= 1} aria-label={`Diminuir quantidade de ${rotulo}`}>−</button>
      <label htmlFor={id} className="visually-hidden">Quantidade de {rotulo}</label>
      <input id={id} className="form-control text-center" type="number" inputMode="numeric" min={1} max={max} value={rascunho ?? valor} onChange={(e) => digitar(e.target.value)} onBlur={concluir} onKeyDown={(e) => { if (e.key === "Enter") concluir(); }} />
      <button type="button" className="btn btn-outline-secondary" onClick={() => onChange(valor + 1)} disabled={valor >= max} aria-label={`Aumentar quantidade de ${rotulo}`}>+</button>
    </div>
  );
}

/* Protege rotas que exigem login (ou papel de admin). */
export function Protegida({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, carregando } = useAuth();
  const local = useLocation();
  if (carregando) return <Carregando texto="Verificando sua sessão…" />;
  if (!user) return <Navigate to={`/entrar?voltar=${encodeURIComponent(local.pathname + local.search)}`} replace />;
  if (admin && user.role !== "admin") return <Vazio titulo="Acesso restrito" texto="Esta área é só para administradores." acao={<Link to="/" className="btn btn-primary">Voltar à loja</Link>} />;
  return <>{children}</>;
}
/* fim de ui.tsx */
