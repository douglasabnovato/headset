/*
 * letra-grande.spec.ts · Com a letra do navegador a 200%, nenhuma tela passa da borda nem corta texto (#90). A fonte muda com o sistema
 * de quem visita, então cada tela roda com quatro tipos de letra.
 */
import { expect, test, type Page } from "@playwright/test";
import { comoAdmin, comoCliente } from "./sessao";

const LETRAS = [
  ["a letra da loja", ""],
  ["letra de máquina", "* { font-family: monospace !important }"],
  ["letra larga", "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; letter-spacing: 2px }"],
  ["letra estreita", "* { font-family: 'Arial Narrow', 'Liberation Sans Narrow', sans-serif !important; letter-spacing: -1px }"],
] as const;

/* A rota e o que prova que ela carregou */
const TELAS = [
  ["/", ".destaque__acoes"],
  ["/?sort=menor-preco", ".produto-card"],
  ["/admin/produtos", ".tabela-admin"],
  ["/admin/relatorios", ".cliente__nome"],
  ["/produto/headset-kitty-quartz-rosa-quartzo", ".display-6"],
] as const;

/* Espera a tela inteira, os cartões e a fonte da loja: medir antes deles deixava passar um preço partido. Sem rede, vale a do sistema */
async function abrir(page: Page, [rota, pronto]: (typeof TELAS)[number], estilo = "") {
  await page.goto(rota);
  await expect(page.locator(`#conteudo ${pronto}`).first()).toBeVisible();
  if (rota === "/") await expect(page.locator(".produto-card").first()).toBeVisible();
  await page.addStyleTag({ content: `html { font-size: 200% } ${estilo}` });
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

/* Os textos que passam da tela ou do cartão que os corta. O que está numa caixa que rola, o que é só do leitor de tela e o atalho "Pular", fora da tela até o foco, não contam */
async function textosCortados(page: Page) {
  return page.evaluate(() => {
    const textos = document.createTreeWalker(document.querySelector("#root")!, NodeFilter.SHOW_TEXT);
    const cortados: string[] = [];
    while (textos.nextNode()) {
      const no = textos.currentNode as Text;
      const pai = no.parentElement!;
      if (!no.data.trim() || pai.closest(".table-responsive, .visually-hidden, .pular, select, dialog")) continue;
      const trecho = document.createRange();
      trecho.selectNodeContents(no);
      const caixa = trecho.getBoundingClientRect();
      if (!caixa.width) continue;
      const limite = pai.closest(".produto-card, .card, .destaque")?.getBoundingClientRect() ?? { left: 0, right: document.documentElement.clientWidth };
      if (caixa.left < limite.left - 1 || caixa.right > limite.right + 1) cortados.push(`${no.data.trim()} (${Math.round(caixa.right)} de ${Math.round(limite.right)})`);
    }
    return cortados;
  });
}

for (const largura of [320, 375, 768, 1280]) {
  for (const [nome, estilo] of LETRAS) {
    test(`a 200% em ${largura} px, com ${nome}, a loja e o admin cabem na tela (#90)`, async ({ page }) => {
      await comoAdmin(page);
      await page.setViewportSize({ width: largura, height: 812 });
      for (const tela of TELAS) {
        const [rota] = tela;
        await abrir(page, tela, estilo);
        const pagina = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(pagina, `${rota}: a página tem ${pagina} px`).toBeLessThanOrEqual(largura);
        expect(await textosCortados(page), rota).toEqual([]);
      }
    });
  }
}

/* A regra de partir a palavra é só a última saída: o preço e o botão ficam inteiros, também com letra larga (#93), que é a de quem está sem a fonte da loja */
for (const [nome, estilo] of LETRAS) for (const largura of [320, 375, 768, 1280]) test(`a 200% em ${largura} px, com ${nome}, os preços e o botão do destaque não partem no meio (#90)`, async ({ page }) => {
  await page.setViewportSize({ width: largura, height: 812 });
  for (const tela of [TELAS[0], TELAS[1], TELAS[4]]) {
    const [rota] = tela;
    await abrir(page, tela, estilo);
    const partidas = await page.evaluate(() =>
      [...document.querySelectorAll(".preco-por, .preco-de, .produto-card__preco, .produto-card s, .btn-game, .destaque__titulo, .display-6")].flatMap((alvo) => {
        const textos = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT);
        const achadas: string[] = [];
        while (textos.nextNode()) {
          const no = textos.currentNode as Text;
          if (no.parentElement!.closest(".visually-hidden")) continue;
          for (const palavra of no.data.matchAll(/\S+/g)) {
            const trecho = document.createRange();
            trecho.setStart(no, palavra.index);
            trecho.setEnd(no, palavra.index + palavra[0].length);
            if (new Set([...trecho.getClientRects()].map((r) => Math.round(r.top))).size > 1) achadas.push(palavra[0]);
          }
        }
        return achadas;
      }),
    );
    expect(partidas, rota).toEqual([]);
  }
});

test("a 200% em 320 px, a tabela de vendas rola na caixa dela, com as setas (#90)", async ({ page }) => {
  await comoAdmin(page);
  await page.setViewportSize({ width: 320, height: 812 });
  await page.goto("/admin/relatorios");
  const caixa = page.getByRole("region", { name: "Tabela de vendas por estado" });
  await expect(caixa.getByRole("table")).toBeVisible();
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await page.getByRole("link", { name: "← Produtos" }).focus();
  await page.keyboard.press("Tab");
  await expect(caixa).toBeFocused();
  /* O Chrome foca sozinho uma caixa que rola; outros navegadores precisam do atributo */
  await expect(caixa).toHaveAttribute("tabindex", "0");
  for (let i = 0; i < 12; i += 1) await page.keyboard.press("ArrowRight");
  await expect.poll(() => caixa.evaluate((c) => Math.round(c.scrollWidth - c.clientWidth - c.scrollLeft)), "a última coluna aparece").toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
});

test("a 200% em 1280 px, a busca fica ao lado do logotipo, e os links, embaixo (#90)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/entrar");
  const topo = page.locator("#root > header.topo");
  await expect(topo).toBeVisible();
  /* As três de uma vez: a letra da loja chega em partes, e uma a uma o teste comparava o logotipo de antes com o link de depois */
  const alvos = topo.locator(".marca").or(topo.getByRole("searchbox")).or(topo.getByRole("link", { name: "Desejos" }));
  await expect(alvos).toHaveCount(3);
  const caixas = () => alvos.evaluateAll((pecas) => pecas.map((peca) => peca.getBoundingClientRect().toJSON() as DOMRect));
  const meio = (c: { y: number; height: number }) => c.y + c.height / 2;
  const [logo, busca, link] = await caixas();
  expect([Math.abs(meio(logo) - meio(busca)) < 10, Math.abs(meio(logo) - meio(link)) < 10], "com a letra normal, tudo numa linha").toEqual([true, true]);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const [logo2, busca2, link2] = await caixas();
  expect(Math.abs(meio(logo2) - meio(busca2))).toBeLessThan(20);
  expect(link2.y).toBeGreaterThan(logo2.y + logo2.height - 1);
});

/* O cabeçalho preso não pode esconder o campo em uso (#93). Sem animação: com ela, a página ainda está rolando quando o teste mede */
test.describe("cabeçalho preso", () => {
  test.use({ reducedMotion: "reduce" });
  const topo = (page: Page) => page.locator("#root > header.topo");
  const letra = (page: Page, tamanho: number) => page.addStyleTag({ content: `html { font-size: ${tamanho}% }` });

  for (const tamanho of [100, 200]) for (const [largura, altura] of [[320, 640], [375, 812], [768, 1024], [1280, 720]]) {
    test(`a ${tamanho}% em ${largura} px, Shift + Tab nunca para embaixo do cabeçalho (#93)`, async ({ page }) => {
      await comoAdmin(page);
      await page.setViewportSize({ width: largura, height: altura });
      for (const [rota, pronto] of [TELAS[0], TELAS[2]]) {
        await page.goto(rota);
        await expect(page.locator(`#conteudo ${pronto}`).first()).toBeVisible();
        if (rota === "/") await expect(page.locator(".produto-card").first()).toBeVisible();
        await letra(page, tamanho);
        await page.evaluate(() => document.fonts.ready);
        await page.locator(".rodape a").last().focus();
        const cobertos: string[] = [];
        let vistos = 0;
        for (let i = 0; i < 90; i += 1) {
          await page.keyboard.press("Shift+Tab");
          const foco = await page.evaluate(() => {
            const campo = document.activeElement!;
            if (!campo.closest("#conteudo")) return null;
            const cabecalho = document.querySelector("#root > header.topo")!.getBoundingClientRect();
            const caixa = campo.getBoundingClientRect();
            return { nome: campo.getAttribute("aria-label") || campo.textContent || campo.id, coberto: caixa.top < cabecalho.bottom - 1 && caixa.bottom > cabecalho.top + 1 };
          });
          if (foco) vistos += 1;
          else if (vistos) break;
          if (foco?.coberto) cobertos.push(foco.nome);
        }
        expect(vistos, `${rota}: o teste passou pela página`).toBeGreaterThan(20);
        expect(cobertos, rota).toEqual([]);
      }
    });
  }

  test("fica preso com a letra normal e solta quando passa de uma linha ou de um quinto da tela (#93)", async ({ page }) => {
    for (const [largura, altura, tamanho, preso] of [[320, 640, 100, true], [375, 812, 100, true], [812, 375, 100, true], [1200, 812, 100, true], [1280, 720, 100, true], [768, 1024, 200, true], [320, 812, 200, false], [812, 375, 200, false], [1280, 812, 200, false]] as const) {
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto("/");
      await expect(page.locator(".produto-card").first()).toBeVisible();
      await letra(page, tamanho);
      await page.evaluate(() => window.scrollTo(0, 900));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(800);
      const caixa = (await topo(page).boundingBox())!;
      const onde = `${largura} × ${altura} px a ${tamanho}%`;
      if (preso) {
        expect(caixa.y, onde).toBe(0);
        expect(caixa.height, `${onde}: até um quinto da tela`).toBeLessThanOrEqual(altura / 5);
      } else expect(caixa.y + caixa.height, onde).toBeLessThanOrEqual(0);
    }
  });

  test("com a letra normal, usar o cabeçalho não rola a página (#93)", async ({ page }) => {
    /* O que muda de altura acima do ponto lido muda o número da rolagem, e o navegador compensa: na tela, nada anda. Por isso a letra da loja, que
       pode chegar no meio do teste, fica de fora, e o destaque, que soma 75 px, já tem de estar lá */
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (pedido) => pedido.abort());
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    await expect(page.locator(TELAS[0][1])).toBeVisible();
    await expect(page.locator(".produto-card").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 900));
    await topo(page).getByRole("link", { name: "Desejos" }).focus();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press("Shift+Tab");
    await topo(page).getByRole("searchbox").fill("buds");
    expect(await page.evaluate(() => window.scrollY)).toBe(900);
  });

  test("Pular para o conteúdo não deixa o começo embaixo do cabeçalho (#93)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    await expect(page.locator(".produto-card").first()).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.getByRole("link", { name: "Pular para o conteúdo" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#conteudo")).toBeFocused();
    const [cabecalho, conteudo] = [(await topo(page).boundingBox())!, (await page.locator("#conteudo").boundingBox())!];
    expect(conteudo.y).toBeGreaterThanOrEqual(cabecalho.y + cabecalho.height - 1);
  });

  test("a 200% em 320 px, o menu abre e cada link leva à página dele (#93)", async ({ page }) => {
    await comoAdmin(page);
    await page.setViewportSize({ width: 320, height: 640 });
    for (const [nome, caminho] of [["Desejos", "/desejos"], ["Meus pedidos", "/pedidos"], ["Admin", "/admin/produtos"], [/^Carrinho com/, "/carrinho"]] as const) {
      await page.goto("/");
      await expect(page.locator(".produto-card").first()).toBeVisible();
      await letra(page, 200);
      await topo(page).getByRole("button", { name: "Abrir menu" }).click();
      await topo(page).getByRole("link", { name: nome, exact: true }).click();
      await page.waitForURL((url) => url.pathname === caminho);
    }
    await topo(page).getByRole("button", { name: "Abrir menu" }).click();
    await topo(page).getByRole("button", { name: /Tema escuro/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-bs-theme", "dark");
    await topo(page).getByRole("button", { name: "Abrir menu" }).click();
    await topo(page).getByRole("button", { name: /^Sair/ }).click();
    await expect(topo(page).getByRole("link", { name: "Entrar", includeHidden: true })).toBeAttached();
  });
});

test("a caixa da tabela de vendas só recebe foco quando há o que rolar (#93)", async ({ page }) => {
  await comoAdmin(page);
  await page.setViewportSize({ width: 1280, height: 812 });
  await page.goto("/admin/relatorios");
  const caixa = page.getByRole("region", { name: "Tabela de vendas por estado" });
  await expect(caixa.getByRole("table")).toBeVisible();
  await expect(caixa).not.toHaveAttribute("tabindex");
  await page.setViewportSize({ width: 320, height: 812 });
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await expect(caixa).toHaveAttribute("tabindex", "0");
});

/* O botão desce de linha antes de o campo ficar estreito demais para se ler o que foi digitado */
for (const [nome, estilo] of LETRAS) test(`a 200% no celular, com ${nome}, as buscas do menu e do admin mostram o que se digita`, async ({ page }) => {
  await comoAdmin(page);
  for (const largura of [320, 375]) {
    await page.setViewportSize({ width: largura, height: 812 });
    await abrir(page, TELAS[2], estilo);
    await page.getByRole("button", { name: "Abrir menu" }).click();
    for (const rotulo of ["Buscar headphones", "Buscar produto"]) {
      const campo = page.getByLabel(rotulo, { exact: true });
      await campo.fill("buds air");
      const sobra = await campo.evaluate((c: HTMLInputElement) => {
        const s = getComputedStyle(c);
        const texto = document.createElement("span");
        texto.textContent = c.value;
        texto.style.cssText = `position:absolute;white-space:pre;font-size:${s.fontSize};letter-spacing:${s.letterSpacing}`;
        c.after(texto);
        const largo = texto.getBoundingClientRect().width;
        texto.remove();
        return Math.round(c.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - largo);
      });
      expect(sobra, `${rotulo}, a ${largura} px: espaço além de "buds air"`).toBeGreaterThanOrEqual(0);
      const [caixa, botao] = [(await campo.boundingBox())!, (await page.locator("form", { has: campo }).getByRole("button", { name: "Buscar" }).boundingBox())!];
      expect(Math.max(caixa.x + caixa.width, botao.x + botao.width), `${rotulo}, a ${largura} px: o campo e o botão cabem na tela`).toBeLessThanOrEqual(largura);
      if (botao.y > caixa.y + caixa.height - 1) expect(Math.abs(botao.x - caixa.x), `${rotulo}, a ${largura} px: o botão começa na mesma linha do campo`).toBeLessThan(1);
    }
  }
});

/* O −, o número e o + são uma peça só: nunca se separam, e o número cabe no campo (#97). As duas a mais são mais largas que as de qualquer sistema */
const MAIS_LARGAS = [
  ["letra de máquina bem larga", "* { font-family: monospace !important; letter-spacing: 6px }"],
  ["letra larga e bem espaçada", "* { font-family: Verdana, 'DejaVu Sans', sans-serif !important; letter-spacing: 6px }"],
] as const;
for (const tamanho of [100, 200]) for (const [nome, estilo] of [...LETRAS, ...MAIS_LARGAS]) test(`a ${tamanho}%, com ${nome}, o −, o número e o + ficam juntos no produto, no carrinho e no checkout (#97)`, async ({ page }) => {
  test.setTimeout(120_000);
  await comoCliente(page);
  await page.goto("/produto/headset-kitty-quartz-rosa-quartzo");
  const mais = page.getByRole("button", { name: /^Aumentar quantidade de/ });
  for (let i = 1; i < 12; i += 1) await mais.click();
  await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
  for (const rota of ["/produto/headset-kitty-quartz-rosa-quartzo", "/carrinho", "/checkout"]) {
    await page.goto(rota);
    await expect(mais).toBeVisible();
    if (rota.startsWith("/produto")) for (let i = 1; i < 12; i += 1) await mais.click();
    await page.addStyleTag({ content: `html { font-size: ${tamanho}% } ${estilo}` });
    await page.evaluate(() => document.fonts.ready);
    for (const largura of [320, 375, 576, 768, 992, 1200, 1440]) {
      await page.setViewportSize({ width: largura, height: 812 });
      const peca = await page.getByRole("group", { name: /^Quantidade de/ }).evaluate((grupo) => {
        const campo = grupo.querySelector("input")!;
        const s = getComputedStyle(campo);
        const regua = document.createElement("span");
        regua.textContent = campo.value;
        regua.style.cssText = `position:absolute;font-size:${s.fontSize};letter-spacing:${s.letterSpacing}`;
        grupo.parentElement!.append(regua);
        const texto = regua.getBoundingClientRect().width;
        regua.remove();
        const [menos, numero, soma] = [...grupo.querySelectorAll("button, input")].map((e) => e.getBoundingClientRect());
        return {
          valor: campo.value,
          linhas: new Set([menos, numero, soma].map((r) => Math.round(r.top))).size,
          alvos: [menos.width, menos.height, soma.width, soma.height].every((lado) => lado >= 44),
          sobra: campo.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) >= texto,
          inteira: Math.round(grupo.getBoundingClientRect().width) >= 140,
          naTela: soma.right <= document.documentElement.clientWidth && soma.right <= grupo.parentElement!.getBoundingClientRect().right + 1,
        };
      });
      expect(peca, `${rota} a ${largura} px`).toEqual({ valor: "12", linhas: 1, alvos: true, sobra: true, inteira: true, naTela: true });
    }
  }
});

test("na sacola do checkout a 992 px, o preço fica ao lado do nome com a letra normal; a 200%, desce e continua à direita; a 300%, o + continua ao lado do número (#97)", async ({ page }) => {
  await comoCliente(page);
  await page.setViewportSize({ width: 992, height: 812 });
  await page.goto("/produto/headset-kitty-quartz-rosa-quartzo");
  await page.getByRole("button", { name: "Adicionar ao carrinho" }).click();
  await page.goto("/checkout");
  const item = page.locator(".lista-carrinho__item");
  const topo = async (alvo: string) => Math.round((await item.locator(alvo).boundingBox())!.y);
  await expect(item).toBeVisible();
  expect(Math.abs((await topo(".lista-carrinho__preco")) - (await topo(".lista-carrinho__info")))).toBeLessThan(5);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  const direita = await item.evaluate((linha) => {
    const [preco, info] = [".lista-carrinho__preco", ".lista-carrinho__info"].map((alvo) => linha.querySelector(alvo)!.getBoundingClientRect());
    return { desceu: preco.top >= info.bottom, sobraADireita: Math.round(linha.getBoundingClientRect().right - parseFloat(getComputedStyle(linha).paddingRight) - preco.right) };
  });
  expect(direita).toEqual({ desceu: true, sobraADireita: 0 });
  await page.setViewportSize({ width: 320, height: 812 });
  await page.addStyleTag({ content: "html { font-size: 300% }" });
  const linhas = await item.locator(".quantidade").locator("button, input").evaluateAll((pecas) => pecas.map((p) => Math.round(p.getBoundingClientRect().top)));
  expect(new Set(linhas).size).toBe(1);
});
/* fim de letra-grande.spec.ts */
