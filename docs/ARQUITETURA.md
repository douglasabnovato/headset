# Arquitetura · Headset Store

Escrito em 26/12/2026, a partir do código do commit `85bd858`. Só entra aqui o que o código prova. Requisitos, telas e tabela completa de rotas: [ESPECIFICACAO.md](ESPECIFICACAO.md). Publicação: [DEPLOY.md](DEPLOY.md).

## Visão geral

```mermaid
flowchart LR
  P([Pessoa no navegador]) --> F[Tela<br/>React 19 + Vite]
  F -->|/api, com cookie| A[API<br/>Express]
  A --> C[(Cache em memória)]
  A --> B[(SQLite<br/>Drizzle ORM)]
  A --> Q[Fila em memória]
  F -.->|CEP| V[Serviços de CEP]
  F -.->|visita e compra| G[GoatCounter]
```

- **Em desenvolvimento**, são dois processos: o Vite na porta 5173 repassa `/api` e `/uploads` para a API na 3333.
- **Em produção**, é um só: a API também entrega a tela compilada (`dist/`). Tela e API ficam no mesmo endereço.

## Partes

| Parte | Onde | O que faz |
|---|---|---|
| Rotas da tela | `src/App.tsx` | 13 rotas e a página de erro; só a vitrine carrega de início, o resto sob demanda |
| Cliente da API | `src/api/client.ts` | Único ponto que chama `/api`; erro vira `ApiError`, com a lista de campos |
| Sessão | `src/context/AuthContext.tsx` | Guarda só os dados públicos da pessoa; não vê o token |
| Carrinho e desejos | `src/context/CartContext.tsx` | Guarda no `localStorage` um retrato do produto |
| Montagem da API | `server/src/app.ts` | `criarApp()` recebe banco, cache e fila; por isso os testes trocam o banco pela memória |
| Rotas da API | `server/src/routes/` | `auth`, `products`, `orders` (cotação e pedido) e `reports` |
| Acesso | `server/src/middleware/auth.ts` | Lê o cookie e confere a pessoa no banco a cada pedido; `exigirLogin` e `exigirAdmin` barram com 401 e 403 |
| Erros | `server/src/middleware/errors.ts` | Toda falha vira JSON `{ error, details }`; validação devolve 422 |
| Banco | `server/src/db/` | Modelo, migrações e dados de exemplo |
| Entrega da tela | `server/src/lib/front.ts` | Arquivos da `dist/`, rotas do React e hashes da política de segurança |

## Caminho dos dados

### Subida

1. `criarDb()` abre o SQLite e aplica as migrações.
2. `popularSeVazio()` cria os dados de exemplo se não houver produto.
3. A API passa a atender. `/api/health` consulta o banco e responde 503 se ele falhar.

### Vitrine

1. A tela pede `GET /api/products` com busca, filtros, ordem e página.
2. A API valida os filtros e procura no cache, que vale 60 segundos.
3. Sem cache, consulta o banco. Criar, editar ou excluir produto e fechar pedido limpam o cache.

### Compra

```mermaid
sequenceDiagram
  participant T as Tela
  participant A as API
  participant B as SQLite
  T->>A: POST /api/cart/quote (produto e quantidade)
  A-->>T: preço, estoque, frete e problemas
  T->>A: POST /api/orders (com cookie)
  A->>B: início da transação
  A->>B: lê preço e estoque de novo
  A->>B: grava pedido e itens, baixa o estoque
  A->>B: fim da transação
  A->>A: limpa o cache e põe o e-mail na fila
  A-->>T: 201 com o pedido
```

- O preço enviado pela tela nunca é usado: ela manda só produto e quantidade.
- A baixa só acontece se `stock >= quantidade`. Se falhar, a transação inteira volta e a resposta é 409.
- Do cartão, o banco guarda só os 4 últimos números.

### Sessão

1. O login confere a senha com bcrypt e grava um JWT num cookie `httpOnly`, `SameSite=Lax` e, em produção, `Secure`. Ele vale 2 horas.
2. Ao abrir o site, a tela pergunta quem é a pessoa em `GET /api/auth/me`, que responde `null` para visitante.

## Dados

```mermaid
erDiagram
  USERS ||--o{ ORDERS : faz
  ORDERS ||--|{ ORDER_ITEMS : tem
  PRODUCTS ||--o{ ORDER_ITEMS : aparece
```

- Valores em centavos inteiros.
- O item do pedido copia nome e preço do produto, para o histórico não mudar depois.
- Produto já vendido é desativado, e não apagado.

## Decisões

| Decisão | Motivo | O que custa |
|---|---|---|
| Tela e API no mesmo endereço em produção | O cookie funciona sem CORS | Uma parada derruba as duas |
| SQLite com Drizzle | Roda sem instalar servidor de banco | Um processo só escreve; no plano gratuito, os dados somem a cada reinício |
| Token em cookie `httpOnly` | Script da página não consegue ler | Sair apaga o cookie, mas não invalida o token |
| Preço recalculado no servidor | O carrinho do navegador pode estar velho ou alterado | Uma chamada a mais a cada mudança do carrinho |
| Cache e fila escritos no projeto | Mostram o padrão sem outro serviço | Vivem na memória: somem no reinício e não servem a duas cópias da API |
| Espera de até 2,5 s pela imagem de destaque | A imagem conta como o maior elemento da página (#15) | O React pode começar um pouco depois |

## Segurança

- `helmet` com política de conteúdo: scripts só do próprio site, do GoatCounter e os embutidos conferidos por hash.
- Entrada validada com `zod`; corpo de até 100 KB; imagem PNG, JPG ou WebP de até 2 MB.
- Login e cadastro limitados a 10 tentativas cada um, a cada 15 minutos, com contadores separados. A conta é por endereço de rede: quem divide a mesma rede divide o limite.
- Em produção, a API não sobe sem `JWT_SECRET`.
- `DEMO=1` desliga o envio de imagens e só aceita as do catálogo, porque a senha do administrador é pública. Pelo mesmo motivo, endereço, e-mail e telefone de quem compra não são gravados.

## Limites

- **O e-mail de confirmação não é enviado.** A fila só escreve no log, com o e-mail da compra.
- **O pagamento é simulado.** O número do cartão passa pela validação e não vai a nenhum serviço.
- **O pedido nasce "pago" e não muda.** Não há rota para enviar, entregar ou cancelar.
- **A pessoa não consegue apagar a própria conta.**
- **Trocar o e-mail de uma conta direto no banco encerra a sessão dela**, porque o cookie é conferido por id e e-mail.
- **O CEP digitado sai do site:** o navegador consulta serviços de CEP de terceiros. Se falharem, os campos continuam editáveis.

## Como isso é testado

| O que | Onde |
|---|---|
| Regras da API, com banco em memória | `server/tests/api.test.ts` |
| Validações e componentes da tela | `src/**/*.test.ts` e `.test.tsx` |
| Compra, falhas, celular e acessibilidade no navegador | `e2e/` |

O CI roda auditoria, lint, tipos, testes, build e navegador, nesta ordem. Números e datas: [MVP.md](MVP.md).
