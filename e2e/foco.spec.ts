/*
 * foco.spec.ts · O foco do teclado não se perde quando o botão usado sai da tela ou fica longe do que mudou (#105, #106).
 */
import { expect, test, type Page } from "@playwright/test";
import { letraPronta } from "./letra";
import { comoCliente } from "./sessao";

test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, (rota) => rota.abort());
});

/* Quatro itens pela vitrine, no carrinho ou nos desejos. Devolve a tela com os nomes na ordem */
async function comQuatro(page: Page, onde: "/carrinho" | "/checkout" | "/desejos") {
  await page.goto("/");
  await expect(page.locator(".produto-card").first()).toBeVisible();
  const botoes = onde === "/desejos" ? page.locator('.produto-card button[aria-pressed="false"]') : page.locator(".produto-card button.btn-primary:not([disabled])");
  const nomes = await botoes.evaluateAll((lista) => lista.slice(0, 4).map((b) => b.closest(".produto-card")!.querySelector("a")!.getAttribute("href")!));
  for (const href of nomes) await page.locator(".produto-card", { has: page.locator(`a[href="${href}"]`) }).first().locator(onde === "/desejos" ? "button[aria-pressed]" : "button.btn-primary").click();
  await page.goto(onde);
  await expect(linhas(page)).toHaveCount(4);
  return linhas(page).evaluateAll((lista) => lista.map((li) => li.querySelector("a")!.getAttribute("href")!));
}
const linhas = (page: Page) => page.locator(".lista-carrinho__item");
const botao = (page: Page, href: string, acao = "remover") => linhas(page).filter({ has: page.locator(`a[href="${href}"]`) }).locator(`[data-acao="${acao}"]`);

/* Anota, no relógio da página, cada texto que um aviso mostrou e quando o aviso saiu. O aviso dura 3,5 s: procurá-lo na tela depois das outras conferências falhava se
   o teste demorasse mais que isso. Aqui, a demora do teste não muda o resultado */
async function anotarAvisos(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __avisos: { texto: string; entrou: number; saiu: number }[] };
    const caixa = document.querySelector(".avisos")!;
    w.__avisos = [];
    let abertos = new Map<Element, (typeof w.__avisos)[number]>();
    new MutationObserver(() => {
      const agora = performance.now();
      /* Um aviso escondido por CSS não conta */
      const tela = new Map([...caixa.children].filter((e) => e.checkVisibility()).map((e) => [e, e.textContent ?? ""]));
      for (const [e, a] of abertos) if (tela.get(e) !== a.texto) a.saiu = agora;
      abertos = new Map([...tela].map(([e, texto]) => [e, abertos.get(e)?.texto === texto ? abertos.get(e)! : w.__avisos[w.__avisos.push({ texto, entrou: agora, saiu: 0 }) - 1]]));
    }).observe(caixa, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { __avisos: { texto: string; entrou: number; saiu: number }[] }).__avisos);
}

for (const [onde, titulo, aviso] of [
  ["/carrinho", "Seu carrinho está vazio", /removidos? do carrinho/],
  ["/checkout", "Seu carrinho está vazio", /removidos? do carrinho/],
  ["/desejos", "Sua lista de desejos está vazia", /[Rr]emovidos? da lista de desejos/],
] as const) {
  test(`em ${onde}, Remover leva o foco ao vizinho e, no fim, ao título da tela vazia (#105)`, async ({ page }) => {
    if (onde === "/checkout") await comoCliente(page);
    const [a, b, c, d] = await comQuatro(page, onde);
    const avisos = await anotarAvisos(page);
    let removidos = 0;
    /* O do meio, o primeiro, o último e o único */
    for (const [sai, fica] of [[b, c], [a, c], [d, c]]) {
      await botao(page, sai).focus();
      await page.keyboard.press("Enter");
      await expect(linhas(page).locator(`a[href="${sai}"]`)).toHaveCount(0);
      await expect(botao(page, fica)).toBeFocused();
      removidos += 1;
      await expect.poll(async () => (await avisos()).filter((x) => aviso.test(x.texto)).length, "cada remoção muda o aviso").toBeGreaterThanOrEqual(removidos);
    }
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: titulo })).toBeFocused();
    /* O último aviso fica o tempo de ser lido */
    await expect.poll(async () => (await avisos()).at(-1)!.saiu).toBeGreaterThan(0);
    const ultimo = (await avisos()).at(-1)!;
    expect(ultimo.saiu - ultimo.entrou).toBeGreaterThan(3_000);
  });
}

/* Os quatro cliques saem da própria página, um por quadro: a demora da máquina não entra na conta */
for (const largura of [375, 1280])
  test(`quatro ações seguidas viram um aviso só, com a conta, a ${largura} px`, async ({ page }) => {
    await page.setViewportSize({ width: largura, height: 800 });
    const quatro = (alvo: string, primeiro: boolean) =>
      page.evaluate(async ([alvo, primeiro]) => {
        const quadro = () => new Promise((f) => requestAnimationFrame(() => setTimeout(f)));
        for (let i = 0; i < 4; i++) {
          document.querySelectorAll<HTMLElement>(alvo as string)[primeiro ? 0 : i].click();
          await quadro();
        }
        return [...document.querySelectorAll(".aviso")].filter((a) => a.checkVisibility()).map((a) => a.lastChild!.textContent);
      }, [alvo, primeiro] as const);
    for (const [pagina, alvo, texto] of [
      ["/", ".produto-card__adicionar", "4 produtos adicionados ao carrinho."],
      ["/carrinho", '[data-acao="remover"]', "4 produtos removidos do carrinho."],
      ["/", ".produto-card__desejo", "4 produtos adicionados à lista de desejos."],
      ["/desejos", '[data-acao="remover"]', "4 produtos removidos da lista de desejos."],
    ]) {
      await page.goto(pagina);
      await expect(page.locator(alvo).nth(3)).toBeVisible();
      expect(await quatro(alvo, pagina !== "/"), pagina).toEqual([texto]);
    }
  });

/* O que o último aviso diz tem de bater com o que ficou guardado: a ação contrária não pode deixar na tela um aviso que já é mentira (#139) */
test.describe("no celular, o último aviso diz o estado final (#139)", () => {
  test.use({ viewport: { width: 375, height: 812 } });
  const guardados = (page: Page, chave: string) => page.evaluate((c) => JSON.parse(localStorage.getItem(c) ?? "[]").length as number, chave);
  /* Clica no mesmo botão, um clique por quadro, e espera todos os avisos saírem. Devolve os textos, na ordem em que apareceram */
  const avisosDe = async (page: Page, acao: () => Promise<void>) => {
    const avisos = await anotarAvisos(page);
    await acao();
    await expect.poll(async () => { const a = await avisos(); return a.length > 0 && a.every((x) => x.saiu > 0); }, { timeout: 20_000 }).toBe(true);
    return (await avisos()).map((a) => a.texto.slice(1));
  };
  const clicar = (page: Page, alvo: string, vezes: number) =>
    page.evaluate(async ([alvo, vezes]) => {
      for (let i = 0; i < (vezes as number); i++) {
        document.querySelector<HTMLElement>(alvo as string)!.click();
        await new Promise((f) => requestAnimationFrame(() => setTimeout(f)));
      }
    }, [alvo, vezes] as const);

  for (const [toques, final, quantos] of [[2, "Removido da lista de desejos.", 0], [3, "Adicionado à lista de desejos.", 1]] as const)
    test(`${toques} toques no coração do mesmo produto`, async ({ page }) => {
      await page.goto("/");
      const coracao = page.locator(".produto-card__desejo").first();
      await expect(coracao).toBeVisible();
      const textos = await avisosDe(page, () => clicar(page, ".produto-card__desejo", toques));
      expect(textos.at(-1)).toBe(final);
      await expect(coracao).toHaveAttribute("aria-pressed", String(quantos === 1));
      expect(await guardados(page, "headset:desejos")).toBe(quantos);
    });

  test("pôr no carrinho e tirar em seguida", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".produto-card__adicionar").first()).toBeVisible();
    const textos = await avisosDe(page, async () => {
      await clicar(page, ".produto-card__adicionar", 1);
      /* Pelo link, sem recarregar: o aviso de antes continua na página */
      await clicar(page, 'a[href="/carrinho"]', 1);
      await expect(page.locator('[data-acao="remover"]')).toHaveCount(1);
      await clicar(page, '[data-acao="remover"]', 1);
    });
    expect(textos.at(-1)).toMatch(/ removido do carrinho\.$/);
    expect(await guardados(page, "headset:carrinho")).toBe(0);
  });

  test("quatro remoções seguidas", async ({ page }) => {
    await comQuatro(page, "/carrinho");
    const textos = await avisosDe(page, () => clicar(page, '[data-acao="remover"]', 4));
    expect(textos.at(-1)).toBe("4 produtos removidos do carrinho.");
    expect(await guardados(page, "headset:carrinho")).toBe(0);
  });
});

test("em /desejos, Mover leva o foco ao Mover do vizinho; se ele está esgotado, ao Remover (#105)", async ({ page }) => {
  /* O terceiro da lista volta esgotado da conferência de preços. A resposta é toda do teste, sem passar pela API */
  let esgotado = 0;
  await page.route("**/api/cart/quote", (rota) => {
    const ids = (rota.request().postDataJSON().items as { productId: number }[]).map((i) => i.productId);
    esgotado ||= ids[2] ?? 0;
    return rota.fulfill({ json: { linhas: ids.map((id) => ({ productId: id, product: { active: true, priceCents: 9900, stock: id === esgotado ? 0 : 5 } })) } });
  });
  const [a, b, c] = await comQuatro(page, "/desejos");
  await expect(botao(page, c, "mover")).toBeDisabled();
  await botao(page, a, "mover").focus();
  await page.keyboard.press("Enter");
  await expect(botao(page, b, "mover")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(botao(page, c)).toBeFocused();
  await expect(linhas(page)).toHaveCount(2);
});

test("segurar o Enter em Remover tira um item só (#105)", async ({ page }) => {
  const [a, b] = await comQuatro(page, "/carrinho");
  await botao(page, a).focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(botao(page, b)).toBeFocused();
  await expect(linhas(page)).toHaveCount(3);
});

test("Esvaziar carrinho leva o foco ao título da tela vazia, e abrir o carrinho já vazio não mexe no foco (#105)", async ({ page }) => {
  await page.goto("/carrinho");
  const titulo = page.getByRole("heading", { name: "Seu carrinho está vazio" });
  await expect(titulo).toBeVisible();
  await expect(titulo).not.toBeFocused();
  await comQuatro(page, "/carrinho");
  await page.getByRole("button", { name: "Esvaziar carrinho" }).focus();
  await page.keyboard.press("Enter");
  await expect(titulo).toBeFocused();
});

const tituloDoCatalogo = (page: Page) => page.locator("#catalogo-titulo");

for (const movimento of ["reduce", "no-preference"] as const) {
  test(`no catálogo, mudar de página leva o foco ao título, ${movimento === "reduce" ? "sem" : "com"} animação (#106)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: movimento });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const pagina = (n: number) => page.getByRole("navigation", { name: "Páginas do catálogo" }).getByRole("button", { name: String(n), exact: true });
    await expect(pagina(2)).toBeVisible();
    await letraPronta(page);
    /* Desce sem animação e espera o navegador avisar a rolagem: o que se mede é só a subida */
    await pagina(2).evaluate((b) => new Promise<void>((pronto) => {
      window.addEventListener("scroll", () => requestAnimationFrame(() => requestAnimationFrame(() => pronto())), { once: true });
      b.scrollIntoView({ block: "center", behavior: "instant" });
      b.focus({ preventScroll: true });
    }));
    const partida = await page.evaluate(() => {
      const paradas: number[] = [];
      (window as unknown as { paradas: number[] }).paradas = paradas;
      window.addEventListener("scroll", () => paradas.push(Math.round(window.scrollY)));
      return window.scrollY;
    });
    await page.keyboard.press("Enter");
    await expect(pagina(2)).toHaveAttribute("aria-current", "page");
    await expect(tituloDoCatalogo(page)).toBeFocused();
    /* O título fica à vista, abaixo do cabeçalho preso */
    await expect.poll(() => page.evaluate(() => Math.round(document.querySelector("#catalogo-titulo")!.getBoundingClientRect().top - document.querySelector("#root > header.topo")!.getBoundingClientRect().bottom))).toBeGreaterThanOrEqual(0);
    await expect(tituloDoCatalogo(page)).toBeInViewport();
    await page.waitForTimeout(700);
    const chegada = await page.evaluate(() => window.scrollY);
    expect(chegada).toBeLessThan(partida);
    const noCaminho = await page.evaluate(([de, ate]) => (window as unknown as { paradas: number[] }).paradas.filter((y) => y < de - 20 && y > ate + 20), [partida, chegada]);
    if (movimento === "reduce") expect(noCaminho, "a subida não é animada").toEqual([]);
    else expect(noCaminho.length, "a subida é animada").toBeGreaterThan(3);
    await page.keyboard.press("Tab");
    await expect(page.getByLabel("Tipo")).toBeFocused();
  });
}

for (const demora of [0, 800]) {
  test(`no catálogo, Limpar filtros leva o foco ao título, que não sai do lugar${demora ? " com o destaque chegando depois" : ""} (#106)`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.route("**/api/products/headset-kitty-quartz-rosa-quartzo", async (rota) => {
      await new Promise((pronto) => setTimeout(pronto, demora));
      return rota.continue();
    });
    const altura = () => tituloDoCatalogo(page).evaluate((h) => Math.round(h.getBoundingClientRect().top));
    for (const caminho of ["/?type=gamer", "/?q=nao-existe"]) {
      const resposta = page.waitForResponse("**/api/products/headset-kitty-quartz-rosa-quartzo");
      await page.goto(caminho);
      const botoes = page.getByRole("button", { name: "Limpar filtros" });
      await expect(botoes).toHaveCount(caminho.includes("q=") ? 2 : 1);
      await letraPronta(page);
      const antes = await altura();
      /* O lugar do título em cada quadro: medir só no fim não acusaria uma rolagem animada */
      await tituloDoCatalogo(page).evaluate((h) => {
        const w = window as unknown as { lugares: number[] };
        w.lugares = [];
        const anotar = () => {
          w.lugares.push(h.getBoundingClientRect().top);
          requestAnimationFrame(anotar);
        };
        anotar();
      });
      await botoes.last().focus();
      await page.keyboard.press("Enter");
      await expect(botoes).toHaveCount(0);
      await expect(page.locator(".produto-card").first()).toBeVisible();
      /* A resposta chega na hora; com o processador ocupado, a página é que leva segundos para desenhar o destaque (medido: até 3,6 s) */
      await resposta;
      await expect(page.locator("#destaque-titulo")).toBeVisible({ timeout: 20_000 });
      await expect(tituloDoCatalogo(page)).toBeFocused();
      await page.waitForTimeout(500);
      const lugares = await page.evaluate(() => (window as unknown as { lugares: number[] }).lugares);
      expect(lugares.length).toBeGreaterThan(5);
      expect(Math.max(...lugares.map((y) => Math.abs(y - antes))), `${caminho}: o título anda na tela`).toBeLessThanOrEqual(30);
      await expect(page).toHaveURL(/\/$/);
    }
  });
}

test("no catálogo, trocar o tipo, a conexão ou a ordem não tira o foco do campo, nem voltar no navegador o leva ao título (#106)", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".produto-card").first()).toBeVisible();
  for (const [campo, chave] of [["Tipo", "type"], ["Conexão", "connection"], ["Ordenar", "sort"]]) {
    await page.getByLabel(campo).focus();
    await page.getByLabel(campo).selectOption({ index: 1 });
    await expect(page).toHaveURL(new RegExp(`${chave}=`));
    await expect(page.getByLabel(campo)).toBeFocused();
  }
  await page.goBack();
  await expect(page).not.toHaveURL(/sort=/);
  await expect(tituloDoCatalogo(page)).not.toBeFocused();
  /* Também depois de limpar: a ida ao título vale uma vez só */
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(tituloDoCatalogo(page)).toBeFocused();
  await page.getByLabel("Tipo").focus();
  await page.goBack();
  await expect(page).toHaveURL(/type=/);
  await expect(page.getByLabel("Tipo")).toBeFocused();
});
/* A página não é filtro: sozinha, não há o que limpar (#117) */
test("no catálogo, Limpar filtros só aparece com filtro, e limpa também a página (#117)", async ({ page }) => {
  const limpar = page.getByRole("button", { name: "Limpar filtros" });
  const destaque = page.locator("#root .destaque");
  await page.goto("/?page=2");
  await expect(page.locator(".produto-card").first()).toBeVisible();
  await expect(limpar).toHaveCount(0);
  await expect(destaque).toHaveCount(0);
  for (const filtro of ["q=headset", "type=gamer", "connection=cabo", "sort=menor-preco"]) {
    await page.goto(`/?${filtro}`);
    await expect(limpar.first()).toBeVisible();
    await expect(destaque).toHaveCount(0);
  }
  await page.goto("/?sort=menor-preco&page=2");
  await expect(page.getByRole("button", { name: "2", exact: true })).toHaveAttribute("aria-current", "page");
  await limpar.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(limpar).toHaveCount(0);
  await expect(page.locator("#destaque-titulo")).toBeVisible();
  /* Com filtro e sem resultado, o título continua a falar da busca */
  await page.goto("/?q=nao-existe");
  await expect(page.getByRole("heading", { name: "Nenhum headphone encontrado" })).toBeVisible();
  /* Um endereço antigo, de uma página que não existe mais */
  await page.goto("/?page=99");
  await expect(page.getByRole("heading", { name: "Esta página não existe" })).toBeVisible();
  await expect(limpar).toHaveCount(0);
  await page.getByRole("button", { name: "Ir à primeira página" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(tituloDoCatalogo(page)).toBeFocused();
});

/* Depois de remover, o aviso não cobre o valor que mudou nem o botão com o foco, de onde quer que a página esteja (#118) */
for (const largura of [320, 375]) for (const altura of [568, 812]) {
  test(`a ${largura} × ${altura} px, o aviso de remover não cobre o resumo nem o foco (#118)`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: largura, height: altura });
    /* Numa máquina ocupada, a rolagem suave engasga, e o aviso, de 3,5 s, sai antes da medida: aqui, a rolagem é imediata, e ele dura 60 s */
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const original = window.setTimeout.bind(window);
      window.setTimeout = ((fazer: TimerHandler, ms?: number, ...resto: unknown[]) => original(fazer, ms === 3500 ? 60_000 : ms, ...resto)) as typeof window.setTimeout;
    });
    const remover = page.locator("#conteudo").getByRole("button", { name: /^Remover/ });
    const aviso = page.locator(".aviso:visible");
    const livre = (onde: string) => expect.poll(() => page.evaluate(() => {
        const caixas = [...document.querySelectorAll(".aviso")].map((a) => a.getBoundingClientRect()).filter((c) => c.width);
        const cobre = (alvo?: Element | null) => !!alvo && caixas.some((a) => { const b = alvo.getBoundingClientRect(); return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; });
        return { resumo: cobre(document.querySelector(".resumo-card")), foco: cobre(document.activeElement), perdido: document.activeElement === document.body, avisos: caixas.length };
    }), { message: onde, timeout: 5_000 }).toEqual({ resumo: false, foco: false, perdido: false, avisos: 1 });
    for (const bloco of ["center", "start", "end"] as const) for (const [itens, qual] of [[3, 0], [3, 2], [2, 0], [2, 1]] as const) {
      await page.goto("/");
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      const comprar = page.locator(".produto-card button.btn-primary:not([disabled])");
      for (let i = 0; i < itens; i += 1) await comprar.nth(i).click();
      await page.goto("/carrinho");
      await expect(remover).toHaveCount(itens);
      await letraPronta(page);
      await remover.nth(qual).evaluate((b, block) => { b.scrollIntoView({ block }); b.focus({ preventScroll: true }); }, bloco);
      /* Até o último, sem esperar o aviso sair: no fim, só o carrinho vazio */
      for (let sobram = itens - 1; sobram >= 0; sobram -= 1) {
        await page.keyboard.press("Enter");
        await expect(remover).toHaveCount(sobram);
        await expect(aviso).toHaveCount(1);
        await expect(aviso).toHaveAttribute("role", "status");
        await expect(aviso).toContainText(/removidos? do carrinho/);
        await livre(`${bloco}, item ${qual + 1} de ${itens}, sobram ${sobram}`);
      }
    }
  });
}
/* fim de foco.spec.ts */
