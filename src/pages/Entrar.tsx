/*
 * Entrar · Login e cadastro na mesma tela (abas), com validação por campo,
 * mensagens da API e retorno para a página de origem (?voltar=).
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { Campo } from "../components/ui";
import { emailOk } from "../lib/validators";

/* Página de login/cadastro. */
export default function Entrar({ modo = "entrar" }: { modo?: "entrar" | "cadastro" }) {
  const { entrar, cadastrar, user, vencida } = useAuth();
  const avisar = useToast();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const voltar = params.get("voltar") || "/";
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [erros, setErros] = useState<Record<string, string>>({});
  const [geral, setGeral] = useState("");
  /* A API recusou o e-mail com a senha (401) */
  const [recusado, setRecusado] = useState(false);
  /* A API respondeu que o e-mail já tem conta (409): o aviso leva a Entrar (#81) */
  const [jaTemConta, setJaTemConta] = useState(false);
  /* Entrar abriu com o e-mail pronto: trazido de Criar conta (#88) ou posto pelo navegador, se ele preencher antes de a tela montar */
  const [comEmail, setComEmail] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const cadastro = modo === "cadastro";

  useEffect(() => {
    document.title = `${cadastro ? "Criar conta" : "Entrar"} · Headset Store`;
    setErros({});
    setGeral("");
    setRecusado(false);
    setJaTemConta(false);
    /* A senha de uma tela quase nunca serve na outra; o e-mail continua. Com ele pronto, em Entrar só falta a Senha (#88) */
    setF((antes) => ({ ...antes, password: "" }));
    setComEmail(!cadastro && !!form.current?.querySelector<HTMLInputElement>("[name='email']")?.value);
  }, [cadastro]);

  /* Num efeito à parte, para o foco chegar com a descrição já na tela: o leitor de tela pula o campo do e-mail e diz qual é */
  useEffect(() => {
    if (comEmail) form.current?.querySelector<HTMLInputElement>("[name='password']")?.focus();
  }, [comEmail]);

  useEffect(() => {
    if (user) navegar(voltar, { replace: true });
  }, [user, navegar, voltar]);

  /* O foco vai ao primeiro campo com erro, da validação local ou da API: o leitor de tela lê o campo com a mensagem (#77) */
  useEffect(() => {
    if (Object.keys(erros).length) form.current?.querySelector<HTMLInputElement>("[aria-invalid='true']")?.focus();
  }, [erros]);

  /* Sem campo apontado: na senha errada, o foco vai à Senha, com o texto selecionado para digitar de novo. Nas outras falhas, como sem
     conexão, volta ao botão, que o perdia para a página por ficar desativado durante o envio */
  useEffect(() => {
    if (!geral || enviando) return;
    if (recusado) {
      const senha = form.current?.querySelector<HTMLInputElement>("[name='password']");
      senha?.focus();
      senha?.select();
    } else if (document.activeElement === document.body) form.current?.querySelector<HTMLButtonElement>("button[type='submit']")?.focus();
  }, [geral, enviando, recusado]);

  /* Valida localmente e envia para a API. */
  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const x: Record<string, string> = {};
    if (cadastro && f.name.trim().length < 3) x.name = "Informe o nome completo.";
    if (!emailOk(f.email)) x.email = "Informe um e-mail válido.";
    if (!f.password) x.password = "Informe a senha.";
    else if (cadastro && (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password))) x.password = "Use 8 caracteres ou mais, com letra e número.";
    setErros(x);
    setGeral("");
    setRecusado(false);
    setJaTemConta(false);
    if (Object.keys(x).length) return;
    setEnviando(true);
    try {
      const u = cadastro ? await cadastrar(f.name, f.email, f.password) : await entrar(f.email, f.password);
      avisar(cadastro ? `Conta criada. Bem-vindo(a), ${u.name.split(" ")[0]}!` : `Olá, ${u.name.split(" ")[0]}!`);
    } catch (err) {
      if (err instanceof ApiError) {
        setErros(err.campos());
        setGeral(err.message);
        setRecusado(err.status === 401);
        setJaTemConta(cadastro && err.status === 409);
      } else setGeral("Não foi possível entrar agora.");
    } finally {
      setEnviando(false);
    }
  };

  const sufixo = params.get("voltar") ? `?voltar=${encodeURIComponent(voltar)}` : "";
  return (
    <section className="auth card mx-auto" aria-labelledby="auth-titulo">
      <div className="card-body p-4">
        <h1 id="auth-titulo" className="h3 mb-1">{cadastro ? "Criar conta" : "Entrar"}</h1>
        <p className="text-body-secondary">{cadastro ? "Leva menos de um minuto." : "Acesse seus pedidos e finalize compras."}</p>
        {vencida && (
          <div className="alert alert-warning py-2" role="status">
            Sua sessão terminou. Entre de novo para continuar.{voltar === "/checkout" && " O carrinho e o endereço continuam nesta aba; o cartão, por segurança, não."}
          </div>
        )}
        {voltar === "/checkout" && !vencida && <div className="alert alert-info py-2">Entre para finalizar sua compra. Seu carrinho está salvo.</div>}
        {geral && <div id="auth-aviso" className="alert alert-danger py-2" role="alert">
          {geral}{jaTemConta && <> <Link to={`/entrar${sufixo}`} className="alert-link auth__entrar">Entrar na sua conta</Link></>}
        </div>}
        <form ref={form} onSubmit={enviar} noValidate className="d-grid gap-3">
          {cadastro && <Campo nome="name" rotulo="Nome completo" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} erro={erros.name} />}
          <Campo nome="email" rotulo="E-mail" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} erro={erros.email} />
          <Campo nome="password" rotulo="Senha" type="password" autoComplete={cadastro ? "new-password" : "current-password"} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} erro={erros.password} aviso={geral && recusado ? "auth-aviso" : comEmail && f.email ? "auth-como" : undefined} ajuda={cadastro ? "Mínimo de 8 caracteres, com letra e número." : undefined} />
          {comEmail && f.email && <span id="auth-como" hidden>Entrando como {f.email}</span>}
          <button type="submit" className="btn btn-primary btn-lg" disabled={enviando}>
            {enviando && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
            {cadastro ? "Criar conta" : "Entrar"}
          </button>
        </form>
        <p className="mt-3 mb-0 text-center">
          {cadastro ? <>Já tem conta? <Link to={`/entrar${sufixo}`}>Entrar</Link></> : <>Ainda não tem conta? <Link to={`/cadastro${sufixo}`}>Criar conta</Link></>}
        </p>
        {!cadastro && <p className="small text-body-secondary mt-3 mb-0 text-center">Demonstração: cliente@headset.dev / Cliente@123 · admin@headset.dev / Admin@123</p>}
      </div>
    </section>
  );
}
/* fim de Entrar */
