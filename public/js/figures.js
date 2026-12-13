// Ilustrações de moda da landing — SVG desenhado em código (sem innerHTML).
// Paleta: vermelho, creme, tinta, vinho e ouro. Folha de bordo como assinatura.
import { s } from "./dom.js";

const INK = "#141414";
const CREAM = "#f3e6d3";
const RED = "#d4142a";
const WINE = "#7d0b17";
const GOLD = "#c9a24a";

const st = (fill, w = 4) => ({ fill, stroke: INK, "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round" });
const line = (stroke, w = 3) => ({ fill: "none", stroke, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" });
const P = (d, attrs) => s("path", { d, ...attrs });
const mirror = (w, ...kids) => s("g", { transform: `translate(${w} 0) scale(-1 1)` }, ...kids);

// Folha de bordo estilizada, centrada em (0,0), ~100 de largura.
export const LEAF_D = (() => {
  const right = [[0, -50], [7, -35], [16, -40], [13, -17], [30, -28], [28, -19], [45, -23], [38, -8], [47, -4], [24, 10], [27, 18], [4, 13], [3, 34]];
  const left = right.slice(1).reverse().map(([x, y]) => [-x, y]);
  const pts = [...right, [-3, 34], ...left.slice(1)];
  return "M" + pts.map(([x, y]) => `${x} ${y}`).join(" L") + " Z";
})();
export const leaf = (x, y, scale, fill, rot = 0, extra = {}) =>
  P(LEAF_D, { fill, transform: `translate(${x} ${y}) rotate(${rot}) scale(${scale})`, ...extra });
export const leafSvg = (fill, label = "") => s("svg", { viewBox: "-50 -52 100 88", class: "leaf-svg", "aria-hidden": label ? undefined : "true" }, P(LEAF_D, { fill }));

// ---------- Imperador: retrato sereno por baixo da armadura ----------
function emperorCore() {
  return s("g", { class: "core" },
    P("M40 540 L52 424 C58 372 110 342 168 334 L232 334 C290 342 342 372 348 424 L360 540 Z", st(CREAM)),
    P("M168 334 L238 452 L254 440 L190 334 Z", { fill: WINE }),
    P("M232 334 L204 384", line(WINE, 14)),
    leaf(110, 470, 0.32, WINE, -18), leaf(300, 500, 0.26, WINE, 22), leaf(86, 400, 0.2, RED, 30),
    P("M176 292 L174 342 L226 342 L224 292 Z", st("#e3b58e")),
    s("ellipse", { cx: 144, cy: 236, rx: 8, ry: 15, ...st("#e3b58e") }),
    s("ellipse", { cx: 256, cy: 236, rx: 8, ry: 15, ...st("#e3b58e") }),
    s("ellipse", { cx: 200, cy: 230, rx: 56, ry: 72, ...st("#e3b58e") }),
    P("M144 216 C138 160 168 140 200 140 C232 140 262 160 256 216 C248 186 230 172 200 172 C170 172 152 186 144 216 Z", st(INK)),
    s("ellipse", { cx: 200, cy: 128, rx: 22, ry: 18, ...st(INK) }),
    P("M164 122 L238 134", line(GOLD, 5)),
    leaf(240, 120, 0.26, RED, 24),
    P("M166 212 Q178 206 190 211 M210 211 Q222 206 234 212", line(INK, 3.5)),
    s("g", { class: "lids" }, P("M168 234 Q178 240 188 234 M212 234 Q222 240 232 234", line(INK, 3))),
    s("g", { class: "open-eyes" },
      P("M166 234 Q178 225 190 234 Q178 240 166 234 Z", { fill: INK }),
      P("M210 234 Q222 225 234 234 Q222 240 210 234 Z", { fill: INK })),
    P("M200 236 L196 260 Q200 264 206 261", line(INK, 2.5)),
    P("M186 280 Q193 276 200 278 Q207 276 214 280 Q200 288 186 280 Z", { fill: WINE }));
}

function scales(x0, x1, y0, y1) {
  let d = "";
  for (let y = y0, row = 0; y <= y1; y += 18, row++) for (let x = x0 + (row % 2) * 8; x + 16 <= x1; x += 16) d += `M${x} ${y} q8 11 16 0 `;
  return P(d, { fill: "none", stroke: INK, "stroke-width": 2.5, opacity: 0.55 });
}
function beadStrings() {
  const out = [];
  for (let x = 112; x <= 288; x += 22) {
    out.push(s("line", { x1: x, y1: 70, x2: x, y2: 106, stroke: GOLD, "stroke-width": 2 }));
    [80, 93, 106].forEach((y, i) => out.push(s("circle", { cx: x, cy: y, r: 4, fill: (i + x / 22) % 2 < 1 ? RED : CREAM, stroke: INK, "stroke-width": 1.5 })));
  }
  return out;
}
const helmetHalf = () => [
  P("M200 96 C128 96 70 140 66 252 L110 252 C112 192 150 162 200 162 Z", st(GOLD, 5)),
  P("M200 110 C140 112 92 150 84 236", line(RED, 9)),
  s("circle", { cx: 98, cy: 210, r: 5, fill: INK }), s("circle", { cx: 126, cy: 154, r: 5, fill: INK }), s("circle", { cx: 168, cy: 124, r: 5, fill: INK }),
];
const pauldronHalf = () => [
  P("M40 336 C36 302 70 282 130 292 L142 386 C112 398 68 398 40 376 Z", st(INK, 5)),
  ...[318, 342, 366].map((y) => P(`M46 ${y} Q92 ${y - 10} 138 ${y + 4}`, line(GOLD, 4))),
  s("circle", { cx: 128, cy: 300, r: 7, fill: RED, stroke: GOLD, "stroke-width": 3 }),
];
const chestHalf = () => [
  P("M200 328 L116 336 C102 382 102 432 116 482 L200 482 Z", st(GOLD, 5)),
  scales(118, 196, 346, 470),
  P("M200 378 A36 36 0 0 0 200 450 Z", st(CREAM, 4)),
  P("M200 394 A20 20 0 0 0 200 434", line(RED, 5)),
];

// Peças: [nome, deslocamento x, y, rotação, início, fim] no progresso 0→1 do scroll.
export const ARMOR = [
  ["crown", 0, -380, -32, 0.04, 0.32],
  ["helm-l", -320, -60, -55, 0.14, 0.46],
  ["helm-r", 320, -60, 55, 0.14, 0.46],
  ["mask", 40, 520, 28, 0.3, 0.62],
  ["pauld-l", -320, 60, -75, 0.42, 0.74],
  ["pauld-r", 320, 60, 75, 0.42, 0.74],
  ["chest-l", -300, 90, -28, 0.52, 0.86],
  ["chest-r", 300, 90, 28, 0.52, 0.86],
  ["belt", 0, 340, 10, 0.62, 0.92],
];

export function drawEmperor({ armored = true, label = "O Imperador da Primavera" } = {}) {
  const root = (...kids) => s("svg", { viewBox: "0 0 400 540", class: `figure emperor ${armored ? "" : "bare"}`, role: "img", "aria-label": label }, s("title", {}, label), ...kids);
  if (!armored) return root(emperorCore());
  const pc = (name, ...kids) => s("g", { class: "pc", "data-pc": name }, ...kids);
  return root(
    emperorCore(),
    pc("belt",
      s("rect", { x: 98, y: 466, width: 204, height: 30, rx: 7, ...st(WINE, 5) }),
      ...[118, 150, 182, 214, 246, 270].map((x) => s("rect", { x, y: 473, width: 18, height: 16, rx: 3, fill: GOLD, stroke: INK, "stroke-width": 2 }))),
    pc("chest-l", ...chestHalf()),
    pc("chest-r", mirror(400, ...chestHalf())),
    pc("pauld-l", ...pauldronHalf()),
    pc("pauld-r", mirror(400, ...pauldronHalf())),
    pc("mask",
      P("M108 168 C108 148 292 148 292 168 L296 262 C296 322 250 354 200 354 C150 354 104 322 104 262 Z", st(CREAM, 5)),
      P("M126 214 L184 228 L184 240 L124 226 Z", { fill: INK }),
      P("M274 214 L216 228 L216 240 L276 226 Z", { fill: INK }),
      P("M138 252 Q160 240 184 254 Q160 262 138 252 Z", { fill: INK }),
      P("M262 252 Q240 240 216 254 Q240 262 262 252 Z", { fill: INK }),
      P("M200 240 L190 292 L210 292", line(INK, 4)),
      s("circle", { cx: 136, cy: 292, r: 17, fill: RED }), s("circle", { cx: 264, cy: 292, r: 17, fill: RED }),
      P("M200 306 C180 302 158 314 138 336 C160 318 182 312 200 316 C218 312 240 318 262 336 C242 314 220 302 200 306 Z", { fill: INK }),
      P("M178 328 Q200 338 222 328", line(INK, 5))),
    pc("helm-l", ...helmetHalf()),
    pc("helm-r", mirror(400, ...helmetHalf())),
    pc("crown",
      P("M150 70 L250 70 L242 110 L158 110 Z", st(INK)),
      s("rect", { x: 152, y: 86, width: 96, height: 9, fill: GOLD }),
      s("rect", { x: 104, y: 52, width: 192, height: 18, rx: 3, ...st(INK) }),
      s("rect", { x: 104, y: 52, width: 192, height: 5, fill: GOLD }),
      ...beadStrings()));
}

// ---------- Elenco: do croqui (traço) ao look final ----------
// "base" vira traço no croqui; "look" (acessórios) só aparece no look final.
const FIG = {
  anpu: {
    base: () => [
      P("M50 400 L60 304 C64 268 98 250 134 242 L166 242 C202 250 236 268 240 304 L250 400 Z", st(WINE)),
      P("M136 186 L134 244 L166 244 L164 186 Z", st(INK)),
      P("M108 246 Q150 304 192 246 L186 236 Q150 286 114 236 Z", st(GOLD, 3)),
      P("M112 252 Q150 296 188 252", line(INK, 3)),
      P("M118 98 L106 14 L144 80 Z", st(INK)), P("M182 98 L194 14 L156 80 Z", st(INK)),
      P("M114 108 C114 72 186 72 186 108 C186 128 172 138 164 148 L158 196 C156 204 144 204 142 196 L136 148 C128 138 114 128 114 108 Z", st(INK)),
      s("ellipse", { cx: 150, cy: 196, rx: 8, ry: 5, fill: "#3a3a3a" }),
      P("M124 110 Q134 102 146 112 Q134 116 124 110 Z", { fill: GOLD }),
      P("M176 110 Q166 102 154 112 Q166 116 176 110 Z", { fill: GOLD }),
    ],
    look: () => [
      P("M116 98 Q150 84 184 98 L184 106 Q150 92 116 106 Z", st(GOLD, 2)),
      P("M115 60 L111 30 M185 60 L189 30", line(GOLD, 3)),
      P("M146 112 L156 122 M124 112 L114 118", line(GOLD, 2)),
      P("M62 304 C74 336 72 372 66 400 M238 304 C226 336 228 372 234 400", line(CREAM, 3)),
      P("M150 300 m-7 0 a7 9 0 1 0 14 0 a7 9 0 1 0 -14 0 M150 309 L150 340 M138 318 L162 318", line(GOLD, 4)),
      leaf(196, 332, 0.2, RED, -14),
    ],
  },
  lua: {
    base: () => [
      P("M150 40 C108 40 92 76 92 120 L88 252 C100 264 118 264 124 252 L122 130 C122 100 134 80 150 76 C166 80 178 100 178 130 L176 252 C182 264 200 264 212 252 L208 120 C208 76 192 40 150 40 Z", st("#1a1112")),
      P("M136 168 L134 236 L166 236 L164 168 Z", st("#c68a62")),
      P("M60 400 L66 302 C68 264 96 246 134 238 L150 292 L166 238 C204 246 232 264 234 302 L240 400 Z", st(INK)),
      P("M134 238 L150 292 L166 238 Z", st("#c68a62", 3)),
      P("M134 238 L150 292 L138 304 L118 250 Z", st(RED, 3)), P("M166 238 L150 292 L162 304 L182 250 Z", st(RED, 3)),
      s("ellipse", { cx: 150, cy: 126, rx: 34, ry: 48, ...st("#c68a62") }),
      P("M150 76 C130 78 116 96 114 120 C124 100 140 86 150 84 C160 86 176 100 186 120 C184 96 170 78 150 76 Z", { fill: "#1a1112" }),
      P("M126 110 Q134 105 142 109 M158 109 Q166 105 174 110", line(INK, 2.5)),
      P("M128 122 Q135 117 142 122 Q135 125 128 122 Z", { fill: INK }), P("M158 122 Q165 117 172 122 Q165 125 158 122 Z", { fill: INK }),
      P("M150 126 L147 144 Q150 147 154 145", line(INK, 2)),
      P("M140 158 Q145 154 150 156 Q155 154 160 158 Q150 166 140 158 Z", { fill: "#9e0f1f" }),
    ],
    look: () => [
      P("M114 116 L146 113 Q146 133 131 133 Q114 133 114 116 Z", st(INK, 2.5)), P("M186 116 L154 113 Q154 133 169 133 Q186 133 186 116 Z", st(INK, 2.5)),
      P("M146 116 L154 116 M114 116 L106 110 M186 116 L194 110", line(GOLD, 2.5)),
      s("circle", { cx: 114, cy: 148, r: 4, fill: GOLD }), P("M114 152 L108 174 L114 186 L120 174 Z", st(GOLD, 2)),
      s("circle", { cx: 186, cy: 148, r: 4, fill: GOLD }), P("M186 152 L180 174 L186 186 L192 174 Z", st(GOLD, 2)),
      leaf(200, 300, 0.22, RED, 12), leaf(204, 296, 0.1, CREAM, 12),
    ],
  },
  ayo: {
    base: () => [
      P("M134 168 L132 230 L168 230 L166 168 Z", st("#5b3423")),
      P("M128 238 L150 400 L172 238 Z", st(CREAM, 3)),
      P("M56 400 L62 298 C66 264 96 246 128 238 L140 322 L150 400 Z", st(WINE)),
      P("M244 400 L238 298 C234 264 204 246 172 238 L160 322 L150 400 Z", st(WINE)),
      P("M130 214 C130 230 170 230 170 214 L172 244 C160 254 140 254 128 244 Z", st(CREAM, 3)),
      s("ellipse", { cx: 114, cy: 128, rx: 6, ry: 11, ...st("#5b3423", 3) }), s("ellipse", { cx: 186, cy: 128, rx: 6, ry: 11, ...st("#5b3423", 3) }),
      s("ellipse", { cx: 150, cy: 124, rx: 36, ry: 48, ...st("#5b3423") }),
      P("M114 112 C112 72 130 60 150 60 C170 60 188 72 186 112 C180 92 166 86 150 86 C134 86 120 92 114 112 Z", st(INK, 3)),
      P("M116 128 C116 162 132 176 150 176 C168 176 184 162 184 128 C180 148 172 156 162 158 C156 152 144 152 138 158 C128 156 120 148 116 128 Z", { fill: INK }),
      P("M126 108 L142 107 M158 107 L174 108", line(INK, 4)),
      P("M128 120 Q135 115 142 120 Q135 123 128 120 Z", { fill: INK }), P("M158 120 Q165 115 172 120 Q165 123 158 120 Z", { fill: INK }),
      P("M147 124 L145 140 Q150 145 157 140 L154 124", line("#2a120a", 2)),
      P("M140 162 Q150 166 160 162", line(CREAM, 2.5)),
    ],
    look: () => [
      s("rect", { x: 118, y: 112, width: 28, height: 15, rx: 2, ...st(INK, 2.5) }), s("rect", { x: 154, y: 112, width: 28, height: 15, rx: 2, ...st(INK, 2.5) }),
      P("M146 118 L154 118 M118 116 L110 114 M182 116 L190 114", line(GOLD, 2.5)),
      s("circle", { cx: 113, cy: 142, r: 4.5, fill: "none", stroke: GOLD, "stroke-width": 2.5 }),
      P("M134 250 Q150 282 166 250", line(GOLD, 3)), P("M138 256 Q150 292 162 256", line(GOLD, 2)),
      P("M200 300 L222 296 L224 312 L204 314 Z", st(RED, 2)), leaf(212, 300, 0.12, CREAM, -10),
    ],
  },
};

export const CAST = [
  { id: "anpu", name: "Anpu", basic: "croqui", look: "alta-costura do Nilo", lang: "es-MX", says: "¿Qué onda?", tr: "E aí, tudo certo?" },
  { id: "lua", name: "Lua", basic: "croqui", look: "editorial Paris", lang: "fr-FR", says: "C'est ouf.", tr: "Que loucura." },
  { id: "ayo", name: "Ayo", basic: "croqui", look: "alfaiataria Lagos", lang: "en-US", says: "No cap.", tr: "Sério, sem mentira." },
];

export function drawCast(id, name) {
  const sketch = (els) => els.map((el) => {
    for (const n of [el, ...el.querySelectorAll("*")]) n.setAttribute("pathLength", "1");
    return el;
  });
  return s("svg", { viewBox: "0 0 300 400", class: `figure cast-svg ${id}`, role: "img", "aria-label": `${name}: do croqui ao look final` },
    s("g", { class: "base" }, ...sketch(FIG[id].base())),
    s("g", { class: "look" }, ...FIG[id].look()));
}
