// Landing da VOGA: abertura vermelha, imperador que perde a armadura no scroll,
// elenco que vai do croqui ao look no hover, minimapa por idioma, mini-filme de curiosidades
// e folhas de bordo caindo (coleção primavera).
import { h, s, $ } from "./dom.js";
import { drawEmperor, drawCast, leafSvg, ARMOR, CAST } from "./figures.js";

const LANGS = {
  en: { name: "Inglês", native: "English", voice: "en-US", speakers: "≈ 1,5 bilhão de falantes" },
  es: { name: "Espanhol", native: "Español", voice: "es-ES", speakers: "≈ 560 milhões de falantes" },
  fr: { name: "Francês", native: "Français", voice: "fr-FR", speakers: "≈ 320 milhões de falantes" },
  it: { name: "Italiano", native: "Italiano", voice: "it-IT", speakers: "≈ 68 milhões de falantes" },
  de: { name: "Alemão", native: "Deutsch", voice: "de-DE", speakers: "≈ 135 milhões de falantes" },
};

// [nome, latitude, longitude, observação]
const PLACES = {
  en: [["EUA", 39, -98], ["Canadá", 56, -106], ["Reino Unido", 54, -2], ["Irlanda", 53, -8], ["Jamaica", 18, -77], ["Nigéria", 9, 8], ["África do Sul", -30, 25], ["Índia", 22, 79, "oficial ao lado do híndi"], ["Austrália", -25, 134], ["Nova Zelândia", -41, 174]],
  es: [["Espanha", 40, -4], ["México", 23, -102], ["Cuba", 21.5, -79], ["Colômbia", 4, -73], ["Venezuela", 7, -66], ["Peru", -10, -76], ["Chile", -33, -71], ["Argentina", -34, -64], ["EUA", 37, -110, "≈ 40 milhões de nativos"], ["Guiné Equatorial", 1.6, 10.3]],
  fr: [["França", 46, 2], ["Bélgica", 50.5, 4.5], ["Suíça", 46.8, 7.2], ["Quebec", 52, -72], ["Haiti", 19, -72.3], ["Senegal", 14.5, -14.5], ["Costa do Marfim", 7.5, -5.5], ["RD Congo", -4, 21.8], ["Marrocos", 31.8, -7, "muito usado, não oficial"], ["Madagascar", -19, 47]],
  it: [["Itália", 42.8, 12.5], ["San Marino", 43.9, 12.45], ["Vaticano", 41.9, 12.45], ["Suíça", 46.2, 8.9, "cantão do Ticino"], ["Ístria", 45.2, 13.8, "minoria na Eslovênia e Croácia"], ["Buenos Aires", -34.6, -58.4, "diáspora"], ["São Paulo", -23.5, -46.6, "diáspora"], ["Nova York", 40.7, -74, "diáspora"]],
  de: [["Alemanha", 51, 10], ["Áustria", 47.5, 14.5], ["Suíça", 46.8, 8.2], ["Liechtenstein", 47.15, 9.55], ["Luxemburgo", 49.8, 6.1], ["Bélgica", 50.4, 6.2, "comunidade germanófona"], ["Tirol do Sul", 46.7, 11.4, "Itália"], ["Namíbia", -22, 17, "minoria"]],
};

// Cenas do mini-filme: [destaque, título, texto, frase para ouvir no idioma]
const FILM = {
  en: [
    ["1,5 bi", "Mais gente aprende do que nasce falando", "O inglês tem cerca de 1,5 bilhão de falantes, e só uns 380 milhões são nativos. A maioria aprendeu, igualzinho a você.", "Nice to meet you!"],
    ["bye", "Goodbye era uma bênção", "“Goodbye” é a contração de “God be with ye”, Deus esteja com você. Com o tempo, sobrou só o “bye”.", "Goodbye! God be with ye."],
    ["set", "A palavra mais confusa", "“Set” chegou a ter mais de 430 sentidos no Oxford English Dictionary. No inglês, contexto é tudo.", "Set the table. The sun has set."],
    ["Q", "Quatro letras mudas", "“Queue” (fila) se pronuncia igualzinho à letra Q. As outras quatro letras estão ali de enfeite.", "Queue."],
    ["swag", "Gíria de 400 anos", "Shakespeare é o primeiro registro escrito de palavras como “swagger” e “bedroom”. Gíria boa envelhece bem.", "Swagger."],
  ],
  es: [
    ["ñ", "O til nasceu da preguiça", "Copistas medievais escreviam “nn” com um tracinho em cima para economizar pergaminho. O tracinho virou o ñ.", "España, niño, mañana."],
    ["#2", "Segunda língua nativa do mundo", "Quase 500 milhões de pessoas nascem falando espanhol. Só o mandarim tem mais falantes nativos.", "¡Hola! ¿Qué tal?"],
    ["EUA", "Mais falantes que a Espanha", "Somando nativos e quem aprendeu, os Estados Unidos já têm mais falantes de espanhol que a própria Espanha.", "¿Hablas español?"],
    ["ojalá", "Um pedaço do árabe", "“Ojalá” vem do árabe “law šāʾ Allāh”: se Deus quiser. Foram quase 800 anos de árabe na Península Ibérica.", "Ojalá que llueva café."],
    ["¿¡", "Pontuação de ponta-cabeça", "Só o espanhol abre perguntas e exclamações com ¿ e ¡. Você já sabe o tom antes de ler a frase.", "¿En serio? ¡Qué bueno!"],
  ],
  fr: [
    ["80", "Matemática na boca", "Em francês, 80 é “quatre-vingts”: quatro vezes vinte. Na Bélgica e na Suíça, 90 é simplesmente “nonante”.", "Quatre-vingt-dix-neuf."],
    ["29", "Oficial em 29 países", "O francês é língua oficial em 29 países: do Canadá ao Senegal, do Haiti a Madagascar.", "Bonjour tout le monde !"],
    ["Afrique", "O futuro é africano", "A maior parte de quem usa francês no dia a dia já vive na África. Kinshasa é uma das maiores cidades francófonas do mundo.", "Ça va ?"],
    ["beef", "O inglês comeu francês", "Depois de 1066, a corte inglesa falou francês por séculos. Por isso “beef” vem de “bœuf” e “pork” vem de “porc”.", "Le bœuf et le porc."],
    ["oui", "Sim, em latim", "“Oui” vem do latim “hoc ille”, algo como “é isso”. Em mil anos, sete letras viraram um som só.", "Oui, c'est ça !"],
  ],
  it: [
    ["Dante", "O italiano é de Florença", "O italiano padrão nasceu do toscano que Dante usou na Divina Comédia, no século XIV.", "Nel mezzo del cammin di nostra vita."],
    ["2,5%", "Um país sem a própria língua", "Na unificação, em 1861, estima-se que só uns 2,5% dos italianos falavam italiano. O resto falava dialetos.", "Fatta l'Italia, bisogna fare gli italiani."],
    ["ciao", "Ciao era “seu escravo”", "Vem do veneziano “s-ciào vostro”: sou seu escravo. Uma reverência que virou o oi mais famoso do mundo.", "Ciao, bella!"],
    ["a e i o u", "Uma língua que canta", "Quase toda palavra italiana termina em vogal. Não é à toa que a ópera escolheu o italiano.", "Mamma mia, che buono!"],
    ["4", "Oficial em quatro países", "Itália, Suíça, San Marino e Vaticano. E em São Paulo e Buenos Aires você escuta italiano na esquina.", "Andiamo!"],
  ],
  de: [
    ["Aa", "Todo substantivo é VIP", "Em alemão, todo substantivo começa com letra maiúscula: der Hund, die Liebe, das Brot.", "Der Hund, die Katze, das Brot."],
    ["Zug", "Palavras-trem", "O alemão gruda palavras sem limite: Donaudampfschifffahrt é a navegação a vapor no rio Danúbio.", "Donaudampfschifffahrt."],
    ["ẞ", "Uma letra nova em 2017", "O ß passou mais de um século sem maiúscula oficial. Em 2017, o ẞ finalmente entrou nas regras.", "Straße."],
    ["Angst", "O inglês pegou emprestado", "Kindergarten, Angst, Zeitgeist, Wanderlust: o inglês adotou do alemão sem nem traduzir.", "Wanderlust und Zeitgeist."],
    ["#1", "A maior da União Europeia", "É a língua nativa mais falada da União Europeia: Alemanha, Áustria, Luxemburgo, parte da Suíça e da Bélgica.", "Guten Tag!"],
  ],
};

// Contornos bem simplificados dos continentes [lon, lat] — só para o mapa de pontinhos.
const LAND = [
  [[-168, 66], [-162, 70], [-140, 70], [-125, 70], [-95, 72], [-80, 73], [-62, 66], [-56, 52], [-66, 45], [-70, 42], [-76, 38], [-76, 35], [-81, 31], [-80, 25], [-82, 28], [-84, 30], [-90, 29], [-97, 27], [-97, 22], [-94, 18], [-88, 21], [-87, 16], [-83, 11], [-79, 9], [-80, 7], [-86, 12], [-92, 15], [-105, 20], [-110, 24], [-112, 30], [-117, 32], [-121, 35], [-124, 40], [-124, 47], [-130, 55], [-140, 60], [-152, 58], [-165, 60]],
  [[-55, 60], [-45, 60], [-20, 70], [-20, 80], [-60, 82], [-72, 78], [-55, 68]],
  [[-80, 8], [-72, 12], [-62, 11], [-52, 5], [-50, 0], [-35, -5], [-35, -9], [-39, -15], [-40, -22], [-48, -26], [-53, -34], [-58, -38], [-65, -42], [-65, -50], [-69, -55], [-74, -52], [-73, -40], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-77, 4]],
  [[-10, 36], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54], [8, 57], [10, 59], [5, 62], [14, 68], [25, 71], [40, 68], [60, 70], [70, 73], [80, 73], [100, 77], [110, 74], [130, 71], [140, 72], [160, 70], [180, 68], [180, 65], [170, 60], [163, 57], [156, 51], [150, 59], [140, 55], [137, 47], [130, 42], [127, 38], [126, 35], [121, 31], [122, 25], [115, 22], [108, 21], [106, 17], [109, 12], [105, 9], [101, 13], [100, 6], [104, 1], [98, 8], [98, 16], [94, 17], [92, 22], [88, 22], [80, 15], [77, 8], [73, 17], [72, 21], [67, 25], [62, 25], [57, 26], [56, 24], [59, 22], [52, 16], [45, 13], [43, 13], [39, 21], [35, 28], [34, 31], [36, 36], [30, 36], [27, 37], [26, 40], [23, 40], [23, 37], [21, 38], [19, 42], [13, 46], [12, 44], [16, 41], [18, 40], [16, 38], [15, 40], [12, 42], [8, 44], [3, 43], [-1, 37], [-6, 36]],
  [[-5, 50], [1, 51], [2, 53], [-2, 56], [-2, 58], [-5, 58], [-6, 56], [-3, 54], [-5, 52]],
  [[-10, 52], [-6, 52], [-6, 55], [-10, 54]],
  [[-24, 64], [-14, 64], [-14, 66], [-22, 66]],
  [[-17, 21], [-13, 28], [-10, 30], [-6, 36], [10, 37], [11, 33], [20, 31], [32, 31], [34, 28], [37, 18], [43, 12], [51, 12], [48, 5], [40, -3], [40, -10], [35, -20], [33, -26], [27, -34], [19, -35], [15, -27], [12, -17], [13, -8], [9, -1], [9, 4], [4, 6], [-5, 5], [-8, 4], [-13, 8], [-17, 14]],
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  [[114, -22], [122, -18], [130, -12], [137, -12], [137, -16], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [135, -35], [131, -31], [115, -34]],
  [[172, -34], [178, -38], [174, -42], [168, -46], [166, -45], [172, -41]],
  [[130, 31], [135, 34], [140, 36], [142, 40], [141, 45], [139, 40], [133, 35]],
  [[95, 5], [106, -6], [115, -8], [125, -8], [119, -3], [118, 1], [110, 2], [104, -1]],
  [[109, 1], [117, 7], [119, 1], [116, -4], [110, -3]],
  [[120, 18], [126, 7], [122, 8]],
  [[-85, 22], [-74, 20], [-78, 23]],
];

const inPoly = (x, y, poly) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const proj = (lat, lon) => [lon + 180, 90 - lat];
const WORLD = [0, 8, 360, 140];
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

let controller = null;
export function stopLanding() {
  controller?.abort();
  controller = null;
  window.speechSynthesis?.cancel();
}

export function landingView({ planCards }) {
  stopLanding();
  controller = new AbortController();
  const sig = { signal: controller.signal, passive: true };
  const alive = () => controller && !controller.signal.aborted;
  let lang = "en";
  const onLang = [];

  // ---------- 1. Abertura + armadura ----------
  const king = drawEmperor();
  const pieces = ARMOR.map(([name, dx, dy, rot, a, b]) => ({ el: king.querySelector(`[data-pc="${name}"]`), dx, dy, rot, a, b }));
  const captions = [
    ["A gramática é a armadura.", "Impecável, rígida e ninguém fala assim na rua."],
    ["Por baixo dela, a língua viva.", "Gíria, sotaque, ritmo, intenção."],
    ["É essa língua que a VOGA te ensina.", "Converse com uma IA que corrige sua fala, no seu tom."],
  ].map(([t, d], i) => h("div", { class: `cap cap${i}` }, h("b", {}, t), h("span", {}, d)));
  const meter = h("b", {}, "100%");
  const armor = h("section", { class: "armor", "aria-label": "Apresentação" },
    h("div", { class: "stage" },
      h("header", { class: "l-nav" },
        h("a", { href: "#/", onclick: jump("#elenco") }, "Elenco"),
        h("a", { href: "#/", onclick: jump("#mapa") }, "Idiomas"),
        h("a", { href: "#/", class: "logo", onclick: jump("#topo"), "aria-label": "VOGA, topo" }, "VOGA"),
        h("a", { href: "#/", onclick: jump("#planos-l") }, "Planos"),
        h("a", { href: "#/entrar" }, "Entrar")),
      h("p", { class: "hanzi", lang: "zh" }, "春 之 帝"),
      h("h1", { class: "mega", "aria-label": "VOGA" },
        h("span", { class: "half l", "aria-hidden": "true" }, "VO"), h("span", { class: "half r", "aria-hidden": "true" }, "GA")),
      h("div", { class: "hero-king" }, king),
      h("div", { class: "rail left", "aria-hidden": "true" }, h("span", {}, "01 / 05"), h("span", {}, "O Imperador da Primavera"), h("span", {}, "Idiomas como se fala")),
      h("div", { class: "rail right", "aria-hidden": "true" }, h("span", {}, "VOGA®"), h("span", {}, "armadura ", meter), h("span", {}, "Coleção Primavera")),
      h("div", { class: "caps" }, captions),
      h("div", { class: "cue" }, h("span", {}, "role para abrir a armadura"), h("i", {})),
      h("a", { href: "#/criar", class: "l-cta" }, "Começar grátis")));

  // ---------- 2. Faixa de gírias ----------
  const slang = ["no cap", "¿qué onda?", "c'est ouf", "boh", "läuft bei dir", "it's giving", "vale", "magari", "Alter!", "I'm down", "chido", "ça marche", "dai!", "kein Ding"];
  const ticker = h("div", { class: "l-ticker", "aria-hidden": "true" },
    h("div", { class: "track" }, [...slang, ...slang].map((t) => h("span", {}, t, h("i", {}, "✶")))));

  // ---------- 3. Elenco ----------
  const cast = h("section", { class: "l-cast", id: "elenco" },
    h("p", { class: "eyebrow" }, "02 / 05 — o elenco"),
    h("h2", {}, "Todo look começa ", h("em", {}, "no croqui."), h("br"), "Passe o mouse."),
    h("div", { class: "cast-row" }, CAST.map((c) => {
      const card = h("button", { type: "button", class: `ccard ${c.id}`, "aria-pressed": "false", "aria-label": `${c.name}: ver o look final` },
        h("span", { class: "splash", "aria-hidden": "true" }),
        drawCast(c.id, c.name),
        h("span", { class: "quote", lang: c.lang }, c.says, h("small", {}, c.tr)),
        h("span", { class: "cname" }, h("b", {}, c.name), h("span", { class: "who-basic" }, c.basic), h("span", { class: "who-beast" }, c.look)));
      const on = (v) => {
        card.classList.toggle("on", v);
        card.setAttribute("aria-pressed", String(v));
      };
      card.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && on(true), sig);
      card.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && on(false), sig);
      card.addEventListener("click", (e) => {
        if (e.pointerType !== "mouse") on(!card.classList.contains("on"));
        say(c.says, c.lang);
      }, sig);
      return card;
    })));

  // ---------- 4. Escolha de idioma + minimapa ----------
  const tabs = h("div", { class: "lang-tabs", role: "tablist", "aria-label": "Escolha o idioma" },
    Object.entries(LANGS).map(([code, L]) => h("button", {
      type: "button", role: "tab", class: "ltab", dataset: { code }, "aria-selected": String(code === lang),
      onclick: () => setLang(code),
    }, h("b", {}, code.toUpperCase()), h("span", {}, L.native))));
  const map = s("svg", { class: "minimap", viewBox: WORLD.join(" "), role: "img", "aria-label": "Mapa de onde o idioma é falado" });
  const dots = s("g", { class: "land" });
  for (let lat = 78; lat > -58; lat -= 2.6) for (let lon = -178; lon < 180; lon += 2.6) {
    if (LAND.some((p) => inPoly(lon, lat, p))) { const [x, y] = proj(lat, lon); dots.append(s("circle", { cx: x.toFixed(1), cy: y.toFixed(1), r: 0.62 })); }
  }
  const pinLayer = s("g", { class: "pins" });
  map.append(dots, pinLayer);
  const placeList = h("ol", { class: "places" });
  const speakers = h("p", { class: "speakers" });
  const mapTitle = h("h3", {});
  const mapSec = h("section", { class: "l-map", id: "mapa" },
    h("p", { class: "eyebrow" }, "03 / 05 — onde se fala"),
    h("h2", {}, "Escolha a língua.", h("br"), h("em", {}, "O mapa vai junto.")),
    tabs,
    h("div", { class: "map-grid" },
      h("div", { class: "map-box" }, map, h("span", { class: "map-tag" }, "MINIMAPA")),
      h("div", { class: "map-side" }, mapTitle, speakers, placeList)));

  let vb = [...WORLD], vbAnim = 0;
  function zoomTo(target) {
    cancelAnimationFrame(vbAnim);
    const from = [...vb], t0 = performance.now(), dur = reduceMotion() ? 1 : 950;
    const step = (now) => {
      const k = ease(clamp((now - t0) / dur));
      vb = from.map((v, i) => v + (target[i] - v) * k);
      map.setAttribute("viewBox", vb.map((v) => v.toFixed(2)).join(" "));
      if (k < 1 && alive()) vbAnim = requestAnimationFrame(step);
    };
    vbAnim = requestAnimationFrame(step);
  }
  function renderMap() {
    const pts = PLACES[lang].map(([name, lat, lon, note]) => ({ name, note, xy: proj(lat, lon) }));
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { xy: [x, y] } of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const pad = 14, ratio = WORLD[2] / WORLD[3];
    let w = x1 - x0 + pad * 2, hh = y1 - y0 + pad * 2;
    if (w / hh < ratio) w = hh * ratio; else hh = w / ratio;
    w = Math.min(Math.max(w, 60), 360); hh = w / ratio;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const target = [clamp(cx - w / 2, 0, 360 - w), clamp(cy - hh / 2, 0, 180 - hh), w, hh];
    const fs = (w / 46).toFixed(2), r = (w / 120).toFixed(2);
    pinLayer.replaceChildren(...pts.map((p, i) => s("g", { class: "pin", style: undefined },
      s("circle", { cx: p.xy[0], cy: p.xy[1], r: (w / 60).toFixed(2), class: "ring" }),
      s("circle", { cx: p.xy[0], cy: p.xy[1], r, class: "dot" }),
      s("text", { x: p.xy[0] + w / 90, y: p.xy[1] - w / 90, "font-size": fs }, String(i + 1)))));
    [...pinLayer.children].forEach((g, i) => g.style.setProperty("--i", i));
    zoomTo(target);
    mapTitle.textContent = `${LANGS[lang].name} · ${LANGS[lang].native}`;
    speakers.textContent = LANGS[lang].speakers;
    placeList.replaceChildren(...pts.map((p, i) => {
      const li = h("li", {}, h("b", {}, String(i + 1).padStart(2, "0")), h("span", {}, p.name), p.note ? h("small", {}, p.note) : null);
      li.style.setProperty("--i", i);
      return li;
    }));
  }
  onLang.push(renderMap);

  // ---------- 5. Mini-filme de curiosidades ----------
  const bars = h("div", { class: "f-bars" });
  const scene = h("div", { class: "f-scene", "aria-live": "polite" });
  const narrator = h("div", { class: "f-narrator", "aria-hidden": "true" }, leafSvg("#f3e6d3"));
  const playBtn = h("button", { type: "button", class: "f-btn play" }, "pausar");
  const film = h("section", { class: "l-film", id: "filme" },
    h("p", { class: "eyebrow" }, "04 / 05 — sessão curiosidades"),
    h("h2", {}, "Um mini-filme ", h("em", {}, "por idioma.")),
    h("div", { class: "screen" },
      h("div", { class: "letterbox top" }, h("span", { class: "f-title" }), bars),
      h("div", { class: "grain", "aria-hidden": "true" }),
      scene, narrator,
      h("div", { class: "letterbox bottom" },
        h("button", { type: "button", class: "f-btn", onclick: () => go(idx - 1), "aria-label": "Cena anterior" }, "←"),
        playBtn,
        h("button", { type: "button", class: "f-btn", onclick: () => speakScene() }, "ouvir ♪"),
        h("button", { type: "button", class: "f-btn", onclick: () => go(idx + 1), "aria-label": "Próxima cena" }, "→"))));
  const SCENE_MS = 6500;
  let idx = 0, t = 0, playing = true, visible = false, last = 0;
  playBtn.addEventListener("click", () => { playing = !playing; playBtn.textContent = playing ? "pausar" : "play"; }, sig);
  function go(i) {
    const list = FILM[lang];
    idx = (i + list.length) % list.length;
    t = 0;
    const [big, title, text] = list[idx];
    const words = text.split(" ").map((w, k) => { const sp = h("span", {}, w + " "); sp.style.setProperty("--i", k); return sp; });
    const bigEl = h("div", { class: "f-big", lang }, big);
    bigEl.style.setProperty("--n", Math.max(3, big.length));
    scene.replaceChildren(h("div", { class: `f-card k${idx % 3}` },
      h("p", { class: "f-kicker" }, `curiosidade ${String(idx + 1).padStart(2, "0")} — ${LANGS[lang].name}`),
      bigEl, h("h3", {}, title), h("p", { class: "f-text" }, words)));
    $(".f-title", film).textContent = `VOGA apresenta: ${LANGS[lang].native}`;
    bars.replaceChildren(...list.map((_, k) => h("i", { class: k < idx ? "done" : k === idx ? "now" : "" }, h("b", {}))));
    narrator.classList.remove("hop"); void narrator.offsetWidth; narrator.classList.add("hop");
  }
  function speakScene() { say(FILM[lang][idx][3], LANGS[lang].voice); }
  onLang.push(() => go(0));

  // ---------- 6. Recursos, planos, final ----------
  const feats = h("section", { class: "l-feats" },
    h("p", { class: "eyebrow" }, "05 / 05 — o que tem dentro"),
    h("div", { class: "feat-grid" }, [
      ["Conversa com IA", "Sua IA conversa no idioma, corrige cada frase e explica em português, com a voz que você escolher."],
      ["Gírias & fala real", "O que a galera fala na rua, por região, com aviso nas pesadas."],
      ["Memorização", "Repetição espaçada: cada frase volta na hora certa de você esquecer."],
      ["Listening", "Ditado com velocidade ajustável e frases do jeito que nativo fala."],
      ["Pronúncia", "Fale, grave, compare com o nativo e veja a nota palavra por palavra."],
      ["Seguro de verdade", "2FA, senhas com scrypt, sessões protegidas, seus dados exportáveis."],
    ].map(([t2, d], i) => h("article", { class: "feat" }, h("span", {}, String(i + 1).padStart(2, "0")), h("h3", {}, t2), h("p", {}, d)))));
  const plans = h("section", { class: "plans-l l-plans", id: "planos-l" }, h("h2", {}, "Planos"), planCards(null));
  const outro = h("section", { class: "l-outro" },
    h("div", { class: "outro-king" }, drawEmperor({ armored: false, label: "O Imperador da Primavera, sem armadura" })),
    h("h2", {}, "Tira a armadura.", h("br"), "Fala do seu jeito."),
    h("a", { href: "#/criar", class: "l-cta big" }, "Criar conta grátis"),
    h("a", { href: "#/entrar", class: "l-link" }, "Já tenho conta"));
  const foot = h("footer", { class: "l-foot" }, h("span", { class: "logo" }, "VOGA"), h("span", {}, "Idiomas como se fala. © ", String(new Date().getFullYear())));

  // ---------- Cursor e folhas de bordo caindo ----------
  const goo = h("div", { class: "cursor", "aria-hidden": "true" }, h("i"));
  const LEAF_COLORS = ["#f3e6d3", "#f6c7c0", "#7d0b17", "#f3e6d3", "#141414", "#ffb3a7"];
  const petals = h("div", { class: "petals", "aria-hidden": "true" }, Array.from({ length: reduceMotion() ? 0 : 16 }, (_, i) => {
    const el = h("span", { class: "petal" }, h("span", { class: "sway" }, leafSvg(LEAF_COLORS[i % LEAF_COLORS.length])));
    el.style.setProperty("--x", `${(i * 61) % 100}vw`);
    el.style.setProperty("--d", `${11 + ((i * 7) % 9)}s`);
    el.style.setProperty("--dl", `${-((i * 13) % 17)}s`);
    el.style.setProperty("--s", `${14 + ((i * 11) % 22)}px`);
    return el;
  }));
  const stageEl = () => armor.querySelector(".stage");
  let burstDone = false;
  function burst() {
    if (reduceMotion()) return;
    const box = h("div", { class: "burst", "aria-hidden": "true" });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + Math.random() * 0.4, d = 30 + Math.random() * 40;
      const el = h("span", {}, leafSvg(LEAF_COLORS[i % LEAF_COLORS.length]));
      el.style.setProperty("--tx", `${(Math.cos(a) * d).toFixed(1)}vw`);
      el.style.setProperty("--ty", `${(Math.sin(a) * d * 0.8).toFixed(1)}vh`);
      el.style.setProperty("--r", `${Math.round(Math.random() * 720 - 360)}deg`);
      el.style.setProperty("--s", `${18 + Math.round(Math.random() * 26)}px`);
      box.append(el);
    }
    stageEl().append(box);
    setTimeout(() => box.remove(), 2200);
  }
  const intro = h("div", { class: "intro", "aria-hidden": "true" }, h("i", { class: "drop" }));

  const root = h("div", { class: `landing2 ${reduceMotion() ? "still" : ""}`, id: "topo" },
    intro, petals, armor, ticker, cast, mapSec, film, feats, plans, outro, foot, goo);

  function setLang(code) {
    lang = code;
    for (const b of tabs.children) b.setAttribute("aria-selected", String(b.dataset.code === code));
    onLang.forEach((fn) => fn());
  }

  // ---------- Loop de animação ----------
  let mx = innerWidth / 2, my = innerHeight / 2, gx = mx, gy = my;
  window.addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; goo.classList.toggle("hot", !!e.target.closest?.("a, button")); }, sig);
  const finePointer = matchMedia("(pointer: fine)").matches;
  if (!finePointer) goo.remove();

  function armorProgress() {
    const r = armor.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight));
  }
  function frame(now) {
    if (!alive() || !root.isConnected) return;
    // armadura
    const p = armorProgress();
    for (const pc of pieces) {
      const k = ease(clamp((p - pc.a) / (pc.b - pc.a)));
      pc.el.style.transform = k ? `translate(${(pc.dx * k).toFixed(1)}px, ${(pc.dy * k).toFixed(1)}px) rotate(${(pc.rot * k).toFixed(1)}deg)` : "";
      pc.el.style.opacity = k > 0.85 ? String(1 - (k - 0.85) / 0.15) : "";
    }
    armor.style.setProperty("--p", p.toFixed(3));
    king.classList.toggle("free", p > 0.93);
    if (p > 0.9 && !burstDone) { burstDone = true; burst(); }
    if (p < 0.5) burstDone = false;
    meter.textContent = `${Math.round((1 - clamp((p - 0.04) / 0.88)) * 100)}%`;
    captions.forEach((c, i) => c.classList.toggle("on", p >= [0.0, 0.38, 0.78][i] && p < [0.38, 0.78, 1.01][i]));
    armor.classList.toggle("scrolled", p > 0.02);
    // cursor anel
    if (goo.isConnected) {
      gx += (mx - gx) * 0.2; gy += (my - gy) * 0.2;
      goo.style.transform = `translate(${gx.toFixed(1)}px, ${gy.toFixed(1)}px)`;
    }
    // filme
    const dt = last ? now - last : 0;
    last = now;
    if (playing && visible && !document.hidden) {
      t += dt;
      const cur = bars.querySelector(".now b");
      if (cur) cur.style.transform = `scaleX(${clamp(t / SCENE_MS).toFixed(3)})`;
      if (t >= SCENE_MS) go(idx + 1);
    }
    requestAnimationFrame(frame);
  }

  // Revelar seções no scroll e tocar o filme só quando estiver na tela.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.target === film) visible = e.isIntersecting;
      if (e.isIntersecting) e.target.classList.add("in");
    }
  }, { threshold: 0.25 });
  queueMicrotask(() => {
    for (const el of [cast, mapSec, film, feats, outro]) io.observe(el);
    setLang(lang);
    requestAnimationFrame(frame);
  });
  controller.signal.addEventListener("abort", () => { io.disconnect(); cancelAnimationFrame(vbAnim); });
  setTimeout(() => intro.remove(), reduceMotion() ? 0 : 1900);
  return root;

  function jump(sel) {
    return (e) => {
      e.preventDefault();
      $(sel)?.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth" });
    };
  }
}

function say(text, voiceLang) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = voiceLang;
  const v = synth.getVoices().find((x) => x.lang?.replace("_", "-").startsWith(voiceLang.slice(0, 2)));
  if (v) u.voice = v;
  u.rate = 0.95;
  synth.speak(u);
}
