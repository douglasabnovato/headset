/* Desempenho no navegador: CLS da página de produto e da vitrine filtrada (#32), a imagem do destaque só na vitrine (#31) e a letra servida
   pela própria loja (#103) */
import { expect, test, type Page } from "@playwright/test";
import { letraPronta } from "./letra";

const PRODUTO = "/produto/headset-kitty-quartz-rosa-quartzo";
const IMAGEM_DESTAQUE = "/produtos/kitty-quartz.png";

/* Celular, como no Lighthouse móvel; sem animação, para medir só o layout */
test.use({ viewport: { width: 412, height: 823 }, reducedMotion: "reduce" });

test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, (rota) => rota.abort());
});

/* Soma os deslocamentos de layout sem interação, desde o início da página (limite superior do CLS) */
async function medirCls(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __cls: number };
    w.__cls = 0;
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!e.hadRecentInput) w.__cls += e.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  return async () => {
    /* Espera as imagens da tela e dois quadros, para os últimos deslocamentos entrarem na conta */
    /* Só as imagens na tela: as lazy fora da tela ficam com complete === false */
    await page.waitForFunction(() =>
      Array.from(document.images)
        .filter((i) => { const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width > 0; })
        .every((i) => i.complete)
    );
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.waitForTimeout(300);
    return page.evaluate(() => (window as unknown as { __cls: number }).__cls);
  };
}

/* A API responde devagar, como no celular: é quando o conteúdo empurra o que já está na tela */
async function apiLenta(page: Page) {
  await page.route(/\/api\/products/, async (rota) => {
    await new Promise((r) => setTimeout(r, 800));
    await rota.continue();
  });
}

test("CLS da página de produto até 0,1 com a API lenta", async ({ page }) => {
  await apiLenta(page);
  const lerCls = await medirCls(page);
  await page.goto(PRODUTO);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const cls = await lerCls();
  console.log(`CLS ${PRODUTO}: ${cls.toFixed(3)}`);
  expect(cls).toBeLessThanOrEqual(0.1);
});

test("CLS da vitrine filtrada até 0,1 com a API lenta", async ({ page }) => {
  await apiLenta(page);
  const lerCls = await medirCls(page);
  await page.goto("/?q=gamer");
  await expect(page.locator(".produto-card").first()).toBeVisible();
  const cls = await lerCls();
  console.log(`CLS /?q=gamer: ${cls.toFixed(3)}`);
  expect(cls).toBeLessThanOrEqual(0.1);
});

/* Registra os pedidos da imagem do destaque feitos na primeira carga */
function contarImagemDestaque(page: Page) {
  const pedidos: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === IMAGEM_DESTAQUE) pedidos.push(r.url());
  });
  return pedidos;
}

/* Rotas em que nenhum produto da tela usa a imagem do destaque (o Kitty Quartz é gamer).
   Confere a primeira carga, até o "load": o alvo é o <img> do HTML (#31) */
for (const caminho of ["/carrinho", "/produto/vortex-x5-preto-e-vermelho", "/?type=on-ear"]) {
  test(`não baixa a imagem do destaque em ${caminho}`, async ({ page }) => {
    const pedidos = contarImagemDestaque(page);
    await page.goto(caminho);
    await expect(page.getByRole("heading").first()).toBeVisible();
    await page.waitForLoadState("load");
    expect(pedidos).toEqual([]);
  });
}

test("na vitrine sem filtros, o esqueleto pinta a imagem do destaque antes do React", async ({ page }) => {
  const pedidos = contarImagemDestaque(page);
  /* Segura o JavaScript da loja: o que aparece é só o HTML do esqueleto */
  let liberar: () => void = () => {};
  let segurou = false;
  const espera = new Promise<void>((resolve) => (liberar = resolve));
  await page.route(/\/assets\/index-[^/]+\.js$/, async (rota) => {
    segurou = true;
    await espera;
    await rota.continue();
  });
  /* Guarda o elemento de cada entrada de LCP */
  await page.addInitScript(() => {
    const w = window as unknown as { __lcp: Element[] };
    w.__lcp = [];
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries() as (PerformanceEntry & { element: Element | null })[]) if (e.element) w.__lcp.push(e.element);
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto("/", { waitUntil: "commit" });
  const img = page.locator("#app-shell img");
  await expect(img).toHaveAttribute("src", IMAGEM_DESTAQUE);
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  /* O JavaScript da loja ficou mesmo retido, e a imagem do esqueleto virou o LCP antes dele */
  expect(segurou).toBe(true);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __lcp: Element[] }).__lcp.some((el) => el === document.querySelector("#app-shell img"))))
    .toBe(true);
  liberar();
  await expect(page.locator(".produto-card").first()).toBeVisible();
  expect(pedidos.length).toBeGreaterThanOrEqual(1);
});
/* O lugar do destaque já tem a altura final, também com a letra a 200%: o catálogo, embaixo, não desce quando o produto chega (#116) */
for (const tamanho of [100, 200]) {
  test(`com a letra a ${tamanho}%, o catálogo não sai do lugar quando o destaque chega (#116)`, async ({ page }) => {
    let liberar: () => void = () => {};
    let espera = Promise.resolve();
    await page.route("**/api/products/headset-kitty-quartz-rosa-quartzo", async (rota) => {
      await espera;
      return rota.continue();
    });
    for (const largura of [320, 375, 768, 1280]) {
      espera = new Promise((pronto) => (liberar = pronto));
      await page.setViewportSize({ width: largura, height: 812 });
      await page.goto("/");
      await expect(page.locator(".produto-card").first()).toBeVisible();
      await page.addStyleTag({ content: `html { font-size: ${tamanho}% }` });
      await letraPronta(page);
      const destaque = page.locator("#root .destaque");
      const alturas = () => page.evaluate(() => ["#catalogo-titulo", "#root .destaque img"].map((alvo) => document.querySelector(alvo)!.getBoundingClientRect().top + window.scrollY));
      /* O molde não aparece, não é lido e não recebe foco: só o "Carregando" */
      await expect(destaque.getByText("Carregando o destaque…")).toBeVisible();
      await expect(destaque.getByRole("button")).toHaveCount(0);
      await expect(destaque.getByRole("heading")).toHaveCount(0);
      await expect(destaque.getByText("Oferta válida")).toBeHidden();
      const antes = await alturas();
      liberar();
      await expect(page.locator("#destaque-titulo")).toBeVisible();
      await expect(destaque.getByText("Carregando o destaque…")).toHaveCount(0);
      const depois = await alturas();
      for (const i of [0, 1]) expect(Math.abs(depois[i] - antes[i]), `a ${largura} px, ${["o catálogo", "a foto"][i]} anda`).toBeLessThanOrEqual(8);
    }
  });
}

/* A Poppins chega depois do destaque e tem outra largura: a cada troca, uma palavra podia mudar de linha e levar o catálogo junto (#116).
   A letra aumenta pela configuração do navegador, como faz quem precisa dela. A reserva mais estreita e a mais larga imitam aparelhos com
   outras letras instaladas: no Linux da CI, a mesma tela quebrava em outro ponto (#122, #129) */
for (const [tamanho, reserva] of [[100, 1], [125, 1], [150, 1], [200, 1], [100, 0.96], [150, 0.96], [150, 1.04], [200, 1.04]]) {
  test(`com a letra a ${tamanho}% e a reserva a ${reserva * 100}%, o catálogo não sai do lugar quando a letra da loja chega (#122)`, async ({ page }) => {
    test.setTimeout(90_000);
    const navegador = await page.context().newCDPSession(page);
    await navegador.send("Page.setFontSizes", { fontSizes: { standard: (16 * tamanho) / 100, fixed: Math.round((13 * tamanho) / 100) } });
    let trocadas = 0;
    await page.route("**/*.css", async (rota) => {
      const resposta = await rota.fetch();
      const css = (await resposta.text()).replace(/size-adjust:\s*([\d.]+)%/g, (_, n) => {
        trocadas += 1;
        return `size-adjust:${Number(n) * reserva}%`;
      });
      return rota.fulfill({ response: resposta, body: css });
    });
    let liberar: () => void = () => {};
    let espera = Promise.resolve();
    await page.route("**/*.woff2", async (rota) => {
      await espera;
      return rota.continue();
    });
    const catalogo = page.getByRole("heading", { name: "Headphones", exact: true });
    const lugar = () => catalogo.evaluate((titulo) => titulo.getBoundingClientRect().top + window.scrollY);
    for (const largura of [320, 360, 375, 414, 600, 768, 1024, 1280]) {
      espera = new Promise((pronto) => (liberar = pronto));
      await page.setViewportSize({ width: largura, height: 812 });
      await page.goto("/");
      await expect(page.locator("#destaque-titulo")).toBeVisible();
      const antes = await lugar();
      liberar();
      await letraPronta(page);
      expect(Math.abs((await lugar()) - antes), `a ${largura} px, o catálogo sai do lugar`).toBeLessThanOrEqual(8);
    }
    expect(trocadas, "a reserva foi trocada").toBeGreaterThan(0);
    /* Em outra largura, o ajuste não vale mais */
    await page.setViewportSize({ width: 700, height: 812 });
    await expect.poll(() => page.evaluate(() => document.documentElement.style.cssText)).not.toMatch(/--(espaco|altura)-/);
  });
}

/* A letra da loja (#103): vem do mesmo endereço, nos 4 pesos, e só depois do load, para não disputar a rede com a primeira tela */
test("a Poppins vem da própria loja, nos 4 pesos e depois do load", async ({ page, baseURL }) => {
  const pedidos: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font" || /fonts\.(googleapis|gstatic)\.com/.test(r.url())) pedidos.push(r.url());
  });
  await page.goto("/");
  await expect(page.locator(".produto-card").first()).toBeVisible();
  await letraPronta(page);
  await page.evaluate(() => Promise.all([400, 500, 600, 700].map((peso) => document.fonts.load(`${peso} 16px Poppins`))));
  const pesos = await page.evaluate(() => [...document.fonts].filter((f) => f.family.replace(/"/g, "") === "Poppins" && f.status === "loaded").map((f) => f.weight).sort());
  expect(pesos).toEqual(["400", "500", "600", "700"]);
  expect(pedidos).toHaveLength(4);
  for (const pedido of pedidos) expect(new URL(pedido).origin).toBe(baseURL);
  const [inicio, load] = await page.evaluate(() => [
    Math.min(...performance.getEntriesByType("resource").filter((r) => /\/fonte-|\.woff2/.test(r.name)).map((r) => r.startTime)),
    (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming).loadEventStart,
  ]);
  expect(inicio, "a letra só é pedida depois do load").toBeGreaterThanOrEqual(load);
});

test("sem a letra da loja, a página abre com a letra do sistema e sem erro", async ({ page }) => {
  const erros: string[] = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route(/\/assets\/fonte-/, (rota) => rota.abort());
  const falhou = page.waitForEvent("requestfailed", (r) => /\/assets\/fonte-/.test(r.url()));
  await page.goto("/");
  await falhou;
  await expect(page.locator(".produto-card").first()).toBeVisible();
  expect(erros).toEqual([]);
});

test("a licença da Poppins vai junto do site", async ({ request }) => {
  expect(await (await request.get("/licencas/poppins-OFL.txt")).text()).toContain("SIL OPEN FONT LICENSE Version 1.1");
});
/* fim de desempenho.spec.ts */
