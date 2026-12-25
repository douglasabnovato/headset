# Histórico do README

Trechos que saíram do README em 25/12/2026, sem mudança no texto. O estado atual está no README e no MVP.md.

## Estado e próximos passos (09/12/2026)

**Estado:** Vitrine (N2), **8 de 12** critérios atendidos; **Finalizado: não**. Em 21/12/2026, o critério 9 voltou a Parcial: 7 alertas abertos do Dependabot sem decisão (1 de produção e 6 de desenvolvimento; 1 crítico). Os outros três abertos dependem do responsável: publicar no Render (#4, critérios 3 e 7) e criar a conta do GoatCounter (#20, critério 5). Os alertas do Dependabot estão ligados (#35): em 06/12/2026 havia 5 abertos, todos de dependências de desenvolvimento (`cross-spawn`: 1 crítico e 2 altos; `minimatch`: 1 alto e 1 médio), e o `npm audit --omit=dev` dá 0. A decisão de risco "só desenvolvimento; produção 0" fica com o responsável. Detalhes em [docs/MVP.md](MVP.md). O endereço `headset-store.onrender.com` deu 404 em 16/11/2026: o serviço ainda não existe.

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
  - [#35](https://github.com/douglasabnovato/headset/issues/35): os alertas estão ligados, e em 25/12/2026 há 7 abertos: 6 de desenvolvimento e 1 de produção (`semver`, médio). Falta a decisão de risco dele: atualizar os pacotes ou aceitar.
  - [#18](https://github.com/douglasabnovato/headset/issues/18) e [#28](https://github.com/douglasabnovato/headset/issues/28): parecem cumpridas (a `main` protegida e o ciclo de 07/11 na `main`) e ficam para ele conferir e fechar.

**Onde está a documentação**
- [docs/MVP.md](MVP.md): critérios, evidências e hipótese.
- [docs/PLANO-DE-ACAO.md](PLANO-DE-ACAO.md): um plano por ciclo, o mais novo no fim ("Ciclo de 16/11/2026").
- [docs/DEPLOY.md](DEPLOY.md): publicação no Render, passo a passo.
