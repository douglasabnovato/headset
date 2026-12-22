<h1 align="center">🎧 Headset Store</h1>

<p align="center">E-commerce de headphones fullstack em TypeScript · React + Vite + Bootstrap/LESS · Express + Drizzle ORM + SQLite</p>

<p align="center">
  <img alt="Vitrine no tema claro, a 1280 px: destaque do Headset Kitty Quartz em oferta, filtros e o começo da grade de 24 headphones" src="./docs/imagens/vitrine-clara.jpg" width="620">
  <img alt="Vitrine no celular, a 375 px, no tema escuro: o destaque do Headset Kitty Quartz com o botão Adicionar ao carrinho" src="./docs/imagens/vitrine-escura-mobile.jpg" width="200">
</p>
<p align="center"><sub>Capturas de 06/12/2026, no build local do commit <code>1d8f5d0</code> (sprint de 10/12), com os dados do seed.</sub></p>

## Estado e próximos passos (09/12/2026)

**Estado:** Vitrine (N2), **8 de 12** critérios atendidos; **Finalizado: não**. Em 21/12/2026, o critério 9 voltou a Parcial: 7 alertas abertos do Dependabot sem decisão (1 de produção e 6 de desenvolvimento; 1 crítico). Os outros três abertos dependem do responsável: publicar no Render (#4, critérios 3 e 7) e criar a conta do GoatCounter (#20, critério 5). Os alertas do Dependabot estão ligados (#35): em 06/12/2026 havia 5 abertos, todos de dependências de desenvolvimento (`cross-spawn`: 1 crítico e 2 altos; `minimatch`: 1 alto e 1 médio), e o `npm audit --omit=dev` dá 0. A decisão de risco "só desenvolvimento; produção 0" fica com o responsável. Detalhes em [docs/MVP.md](docs/MVP.md). O endereço `headset-store.onrender.com` deu 404 em 16/11/2026: o serviço ainda não existe.

**Na `main`** (`d5ee574`, PR #52, mesclado em 07/12/2026): tudo até 06/12, inclusive o celular a 375 px (#46), o README e o MVP de 06/12 (#44) e as capturas refeitas (#45).
- 18/11 (PR #43, na `main` pelo PR #42 em 19/11): página de produto sem saltos, com o CLS de 0,26 para 0 e a imagem do destaque baixada só na vitrine (#31, #32); axe nas telas logadas, pedidos e admin, nos dois temas, e o Esc no modal do admin com o foco de volta (#36).
- 20/11 (PR #48, na `main` pelo PR #49): o bloco Produto no `docs/MVP.md`, com o problema, o público, a hipótese e a métrica.
- 16/11 (PR #38): axe sem nenhuma violação WCAG A/AA nos dois temas; testes de falha da vitrine; `npm audit` no CI (#26).
- Ciclos de 07/11 a 10/11 (PR #29): Bootstrap por Sass (−43% de CSS), esqueleto da vitrine (LCP local de 3,40 s para 2,07 s), `/api/health` com o banco e a medição de uso pronta.

**Na sprint `developer/sprint-2026-12-10`** (depois do PR #52; vai à `main` no próximo merge do responsável)
- 08/12 (PR #56): o total de cada linha do carrinho com rótulo para o leitor de tela e o "Remover" com 44 px (#51).
- 08/12 e 09/12 (PRs #58, #60, #62, #65 e #66): alvos de toque com pelo menos 44 px no − e no + (#57), na lista de desejos (#59), nos botões e nos cards da home (#61, #63), no cabeçalho e no "Sair" (#64), e a busca do cabeçalho com o texto de exemplo inteiro (#55).
- CI do push da sprint em `0dde9e7` ([run 48233252508](https://github.com/douglasabnovato/headset/actions/runs/48233252508), 09/12/2026): 21 testes do front, 13 da API e 67 de ponta a ponta.

**Próximos passos**
- [#51](https://github.com/douglasabnovato/headset/issues/51), [#55](https://github.com/douglasabnovato/headset/issues/55), [#57](https://github.com/douglasabnovato/headset/issues/57), [#59](https://github.com/douglasabnovato/headset/issues/59), [#61](https://github.com/douglasabnovato/headset/issues/61), [#63](https://github.com/douglasabnovato/headset/issues/63) e [#64](https://github.com/douglasabnovato/headset/issues/64): feitas na sprint, fecham no merge dela na `main`.
- **Com o responsável** (`depende-do-responsavel`):
  - [#4](https://github.com/douglasabnovato/headset/issues/4): publicar no Render pelo Blueprint. Destrava a [#15](https://github.com/douglasabnovato/headset/issues/15), que mede o LCP no site publicado (o local dá 2,07 s).
  - [#20](https://github.com/douglasabnovato/headset/issues/20): criar a conta do GoatCounter.
  - [#19](https://github.com/douglasabnovato/headset/issues/19): revisar a meta da hipótese.
  - [#35](https://github.com/douglasabnovato/headset/issues/35): os alertas estão ligados, mas há 5 abertos, todos de desenvolvimento. Falta a decisão de risco dele: atualizar o `cross-spawn` e o `minimatch` ou aceitar, já que a produção dá 0.
  - [#18](https://github.com/douglasabnovato/headset/issues/18) e [#28](https://github.com/douglasabnovato/headset/issues/28): parecem cumpridas (a `main` protegida e o ciclo de 07/11 na `main`) e ficam para ele conferir e fechar.

**Onde está a documentação**
- [docs/MVP.md](docs/MVP.md): critérios, evidências e hipótese.
- [docs/PLANO-DE-ACAO.md](docs/PLANO-DE-ACAO.md): um plano por ciclo, o mais novo no fim ("Ciclo de 16/11/2026").
- [docs/DEPLOY.md](docs/DEPLOY.md): publicação no Render, passo a passo.

## Sobre

Loja de fones de ouvido construída a partir do teste técnico **Full Stack** (originalmente Laravel + Vue.js, loja de camisetas), adaptado para headphones e para uma stack 100% TypeScript. O card de destaque da vitrine é o layout original deste repositório (frete grátis, preço de/por, botão "físico" de jogo, estoque e ações), agora ligado a dados reais.

**Funcionalidades**
- Catálogo com busca, filtros por tipo e conexão, ordenação e paginação na URL.
- Página de produto, **carrinho** persistente (cotado no servidor) e **lista de desejos**.
- Cadastro e login com sessão em cookie `httpOnly`.
- **Checkout** (exercício 12) com validação de todos os campos, CEP automático via `cep-promise`, indicadores de carregamento, mensagem de sucesso e `console.log` do objeto final.
- Pedido criado em **transação** com baixa de estoque; e-mail de confirmação por **fila**.
- **Histórico de compras** com detalhe e "Comprar de novo".
- **Admin**: CRUD de produtos com upload de imagem (exercício 10) e relatórios de vendas (exercício 14).
- Tema claro/escuro, acessibilidade AA verificada com axe-core, rotas carregadas sob demanda.

## Como rodar

Requisitos: **Node.js 20+** (testado no 22) e npm.

```bash
git clone https://github.com/douglasabnovato/headset.git
cd headset
npm install
npm run dev
```

- Loja: http://localhost:5173 · API: http://localhost:3333/api/health
- O banco SQLite é criado em `server/data/headset.db` e populado automaticamente na primeira execução.

| Conta de demonstração | E-mail | Senha |
|---|---|---|
| Cliente | cliente@headset.dev | Cliente@123 |
| Admin | admin@headset.dev | Admin@123 |

Cartão de teste: `4111 1111 1111 1111`, validade futura (ex.: `12/30`), CVV `123`.

| Script | O que faz |
|---|---|
| `npm run dev` | API (tsx watch) + front (Vite) juntos |
| `npm run dev:web` / `npm run dev:api` | só o front (Vite) / só a API (tsx watch) |
| `npm test` | testes do front (Vitest) e da API (Vitest + Supertest, banco em memória) |
| `npm run lint` | ESLint, sem avisos |
| `npm run test:e2e` | Playwright: compra, falhas da vitrine, axe nos dois temas e celular a 375 px, com API em memória e sem serviço externo (portas: `E2E_API_PORT` e `E2E_WEB_PORT`, padrão 3333 e 4173) |
| `npm run build` | checagem de tipos + build de produção em `dist/` |
| `npm run db:seed` | apaga e recria os dados de exemplo (rode com a API parada, para não servir cache antigo) |
| `npm run typecheck` | tipos do front e da API |
| `npm start` | build e, juntos, a API e o `vite preview` (como no e2e) |
| `npm run start:prod` | só a API, servindo o build (como no Render) |

Variáveis opcionais em `server/.env` (veja `.env.example`). Em produção, `JWT_SECRET` é obrigatório.

## Em produção

**Demonstração:** ainda não publicada (`headset-store.onrender.com` deu 404 em 16/11/2026, ver #4). O `render.yaml` está pronto, e o passo a passo está em `docs/DEPLOY.md`.

- Um único serviço gratuito no Render entrega a API e o front na mesma origem (o cookie de sessão continua `httpOnly` + `SameSite=Lax`, sem CORS).
- Configuração em `render.yaml`: build com `npm ci --include=dev && npm run build`, início com `npm run start:prod`, health check em `/api/health`.
- `DEMO=1` desliga o upload de imagens no admin (as contas de demonstração são públicas).
- Limitações do plano gratuito: o serviço dorme após 15 minutos sem acesso e leva cerca de 1 minuto para acordar; o disco é temporário, então o banco volta aos dados de exemplo a cada reinício.
- CI no GitHub Actions: `npm audit`, lint, tipos, testes, build e testes de ponta a ponta a cada push e PR na `main` e nas `developer/**`. A `main` só aceita PR com o job `verificar` verde.
- Passo a passo completo: [docs/DEPLOY.md](docs/DEPLOY.md).

## Exercícios do teste

| Nº | Tema | Onde |
|---|---|---|
| 1 | Ciclo de vida de componentes | [docs/exercicios/01-ciclo-de-vida.md](docs/exercicios/01-ciclo-de-vida.md) |
| 2 | Autenticação front ↔ back | implementado · [02-autenticacao.md](docs/exercicios/02-autenticacao.md) |
| 3 | Endpoint lento | [03-endpoint-lento.md](docs/exercicios/03-endpoint-lento.md) |
| 4 | CDN | [04-cdn.md](docs/exercicios/04-cdn.md) |
| 5 | Memcached / ElastiCache | implementado (`server/src/lib/cache.ts`) · [05-cache.md](docs/exercicios/05-cache.md) |
| 6 | ORM e N+1 | [06-orm-n-mais-1.md](docs/exercicios/06-orm-n-mais-1.md) |
| 7 | Filas assíncronas | implementado (`server/src/lib/queue.ts`) · [07-filas.md](docs/exercicios/07-filas.md) |
| 8 | Transactions | implementado (`POST /api/orders`) · [08-transactions.md](docs/exercicios/08-transactions.md) |
| 9 | Leitura de log | [09-log.md](docs/exercicios/09-log.md) |
| 10 | CRUD com autenticação | `/admin/produtos` + `server/src/routes/products.ts` |
| 11 | Crítica de código | [11-critica-transformer.md](docs/exercicios/11-critica-transformer.md) |
| 12 | Página de finalização de compra | `/checkout` · `src/pages/Checkout.tsx` |
| 13 | Experiência profissional | [13-experiencia.md](docs/exercicios/13-experiencia.md) (roteiro) |
| 14 | SQL de vendas | [docs/sql/14-vendas.sql](docs/sql/14-vendas.sql) + `/admin/relatorios` |
| 15 | SQL de estoque | [docs/sql/15-estoque.sql](docs/sql/15-estoque.sql) |

Especificação completa (requisitos, modelo de dados, rotas e telas): [docs/ESPECIFICACAO.md](docs/ESPECIFICACAO.md).

## Decisões técnicas

| Decisão | Por quê |
|---|---|
| TypeScript no front e na API | tipos compartilhados de ponta a ponta e erros pegos no build |
| React + Vite (no lugar de Vue) | continuidade com o código existente do repositório; Vite dá dev server rápido e *code splitting* |
| Express + **Drizzle ORM** + **SQLite** | roda com `npm install`, sem Docker nem download de binários; Drizzle gera tipos do schema e SQL legível. Trocar para MySQL/Postgres = trocar o driver |
| Sessão em cookie `httpOnly` (JWT) | token fora do alcance de scripts (XSS); `SameSite=Lax` contra CSRF — mesmo desenho do Laravel Sanctum para SPA |
| Preço sempre calculado no servidor | o carrinho no navegador é só um retrato; a API recota e grava o preço vigente |
| Valores em centavos inteiros | sem erro de arredondamento de ponto flutuante |
| Snapshot de nome e preço no item do pedido | histórico não muda quando o produto é editado ou removido |
| Produto vendido é inativado, não excluído | preserva a integridade do histórico |
| Bootstrap 5.3 + **LESS** | componentes prontos e acessíveis; o LESS personaliza tokens (cores, fonte Poppins, raios), temas claro/escuro, o botão "físico" do layout original e ajustes de contraste AA (`src/styles/main.less`, `tokens.less`) |
| `@faker-js/faker` só no seed | clientes e pedidos de exemplo para histórico e relatórios; o catálogo é curado à mão para ter nomes e especificações coerentes |
| Imagens SVG locais | ilustrações leves, sem depender de sites de terceiros; o upload aceita PNG/JPG/WebP até 2 MB |
| `cep-promise` com fallback | se o serviço de CEP falhar, os campos continuam editáveis e a pessoa é avisada |

## Qualidade

- **Testes da API** (13): cadastro e login, cookie `httpOnly`, 401/403 por papel, CRUD e validações, upload inválido, cache, cotação com preço do servidor, pedido com baixa de estoque, *rollback* quando falta estoque, isolamento do histórico por cliente, relatórios.
- **Testes do front** (18): checkout (Luhn, validade, máscaras, campos obrigatórios), espera do destaque, medição de uso e resumo do carrinho.
- **Testes de ponta a ponta** (67 no CI de 09/12/2026, Playwright; a lista abaixo descreve os 40 de 06/12, e os outros conferem os alvos de toque de 44 px): compra completa (1); carregamento, falha de rede e catálogo vazio na vitrine (3); axe nos temas claro e escuro nas telas abertas (10) e nas logadas, pedidos e admin (4); adição ao carrinho só com o teclado e Esc no modal do admin (2); CLS do produto e da vitrine filtrada e imagem do destaque só na vitrine (6); celular a 375 px, com axe nos dois temas e sem rolagem lateral (10), a 320 px e com um nome longo (3) e a compra inteira só pelo teclado (1) (#46).
- **Acessibilidade**: axe-core (WCAG 2.0/2.1 A e AA) sem violações em vitrine, produto, carrinho, entrar, checkout, pedidos e admin, nos temas claro e escuro, a 1280 px e a 375 px; adição ao carrinho e modal do admin só com o teclado; foco visível, "pular para o conteúdo", `aria-live` para avisos e erros, `aria-invalid` + `aria-describedby` nos campos.
- **Segurança**: o CI falha com alerta alto ou crítico em dependência de produção (`npm audit --omit=dev --audit-level=high`) e só avisa sobre os demais.
- **Performance**: rotas *lazy* (o checkout é um chunk próprio), imagens com dimensões e `loading="lazy"`, cache de listagem com invalidação, `ETag` com `Cache-Control: no-cache`, índices no banco, log de requisições acima de 300 ms.

## Estrutura

```
headset/
├── index.html · vite.config.ts        front (Vite)
├── src/
│   ├── api/ context/ hooks/ lib/       cliente HTTP, sessão, carrinho, validações
│   ├── components/ pages/ pages/admin/
│   └── styles/                         main.less + tokens.less
├── static/                             favicon e imagens dos produtos
├── server/
│   ├── src/ (app, routes, middleware, lib, db, transformers)
│   ├── drizzle/                        migração SQL
│   └── tests/
└── docs/                               especificação, exercícios e SQL
```

<p align="center"><img alt="Checkout com validação: o aviso dos 2 campos e os erros no telefone e no CEP, ao lado da sacola com o total" src="./docs/imagens/checkout.jpg" width="620"></p>
<p align="center"><img alt="Relatórios de vendas do admin: vendas por estado e os 5 clientes que mais compraram, com barras" src="./docs/imagens/admin.jpg" width="620"></p>
<p align="center"><sub>Capturas de 06/12/2026, no build local do commit <code>1d8f5d0</code>, com os dados do seed (clientes fictícios) e uma conta <code>@empresa.test</code> no checkout.</sub></p>

---
Projeto de estudo · marcas, produtos e pagamentos fictícios · por [@douglasabnovato](https://github.com/douglasabnovato)
