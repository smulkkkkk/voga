// Monstrinhos de gosma da landing — SVG desenhado em código (sem innerHTML).
// Paleta flat: tinta, creme, vermelho, ouro e as cores de gosma.
import { s } from "./dom.js";

export const INK = "#141414";
const CREAM = "#f4ead8";
const RED = "#e6263c";
const GOLD = "#f2b632";
const PINK = "#ff5fa2";

const st = (fill, w = 5) => ({ fill, stroke: INK, "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round" });
const P = (d, attrs) => s("path", { d, ...attrs });

// Corpo de gosma: domo + pingos na base.
function slimePath(cx, top, hw, base, drips) {
  const left = cx - hw, right = cx + hw, hgt = base - top;
  let d = `M${left} ${base} C${left} ${top + hgt * 0.25} ${cx - hw * 0.62} ${top} ${cx} ${top} C${cx + hw * 0.62} ${top} ${right} ${top + hgt * 0.25} ${right} ${base}`;
  const w = hw * 0.2;
  for (const [f, dep] of [...drips].sort((a, b) => b[0] - a[0])) {
    const x = cx + f * hw;
    d += ` L${x + w / 2} ${base} C${x + w / 2} ${base + dep * 0.5} ${x + w * 0.35} ${base + dep} ${x} ${base + dep} C${x - w * 0.35} ${base + dep} ${x - w / 2} ${base + dep * 0.5} ${x - w / 2} ${base}`;
  }
  return d + ` L${left} ${base} Z`;
}

function slime({ cx, top, hw, base, fill, shade, drips }) {
  return s("g", { class: "slime" },
    s("ellipse", { cx, cy: base + 8, rx: hw * 1.12, ry: 12, fill: shade, class: "puddle" }),
    P(slimePath(cx, top, hw, base, drips), st(fill)),
    s("ellipse", { cx: cx - hw * 0.5, cy: top + (base - top) * 0.22, rx: hw * 0.1, ry: hw * 0.2, fill: "#fff", opacity: 0.55, transform: `rotate(-24 ${cx - hw * 0.5} ${top + (base - top) * 0.22})` }),
    s("circle", { cx: cx - hw * 0.3, cy: top + (base - top) * 0.1, r: hw * 0.045, fill: "#fff", opacity: 0.7 }));
}

// Olho esbugalhado — a pupila segue o mouse (classe .pupil).
function eye(x, y, r) {
  return s("g", { class: "eye" },
    s("circle", { cx: x, cy: y, r, ...st("#fff", 4), class: "eye-white" }),
    s("g", { class: "pupil" },
      s("circle", { cx: x, cy: y, r: r * 0.44, fill: INK }),
      s("circle", { cx: x - r * 0.14, cy: y - r * 0.16, r: r * 0.13, fill: "#fff" })));
}

function grin(cx, y, w, { fang = false, lips } = {}) {
  return s("g", { class: "mouth" },
    P(`M${cx - w} ${y} Q${cx} ${y + w * 0.9} ${cx + w} ${y} Z`, { ...st(INK, 4), ...(lips ? { stroke: lips, "stroke-width": 6 } : {}) }),
    P(`M${cx - w * 0.42} ${y + w * 0.36} Q${cx} ${y + w * 0.14} ${cx + w * 0.42} ${y + w * 0.36} Q${cx} ${y + w * 0.56} ${cx - w * 0.42} ${y + w * 0.36} Z`, { fill: PINK }),
    fang ? P(`M${cx - w * 0.5} ${y + 1} L${cx - w * 0.36} ${y + w * 0.3} L${cx - w * 0.24} ${y + 1} Z`, { fill: "#fff" }) : null,
    fang ? P(`M${cx + w * 0.24} ${y + 1} L${cx + w * 0.36} ${y + w * 0.3} L${cx + w * 0.5} ${y + 1} Z`, { fill: "#fff" }) : null);
}

const blush = (x, y, r = 14) => s("ellipse", { cx: x, cy: y, rx: r, ry: r * 0.6, fill: PINK, opacity: 0.75 });
const mirror = (...kids) => s("g", { transform: "translate(400 0) scale(-1 1)" }, ...kids);
const svgRoot = (vb, label, cls, ...kids) => s("svg", { viewBox: vb, class: `monster ${cls}`, role: "img", "aria-label": label }, s("title", {}, label), ...kids);

// ---------- Imperador Wú: gosma verde dentro de uma armadura imperial ----------
function kingSlime() {
  return s("g", { class: "core" },
    slime({ cx: 200, top: 120, hw: 150, base: 476, fill: "#c6ff3d", shade: "#8fc21f", drips: [[-0.62, 30], [-0.15, 52], [0.35, 26], [0.72, 40]] }),
    // coroinha torta que sobra depois que a armadura cai
    s("g", { transform: "rotate(14 252 118)" },
      P("M222 126 L226 92 L240 108 L252 86 L264 108 L278 92 L282 126 Z", st(GOLD, 4)),
      s("circle", { cx: 252, cy: 114, r: 5, fill: RED })),
    eye(158, 242, 32), eye(246, 236, 28),
    blush(116, 300), blush(288, 294),
    grin(204, 308, 56, { fang: true }));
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
  P("M200 96 C128 96 70 140 66 252 L110 252 C112 192 150 162 200 162 Z", st(GOLD)),
  P("M200 110 C140 112 92 150 84 236", { fill: "none", stroke: RED, "stroke-width": 9 }),
  s("circle", { cx: 98, cy: 210, r: 5, fill: INK }), s("circle", { cx: 126, cy: 154, r: 5, fill: INK }), s("circle", { cx: 168, cy: 124, r: 5, fill: INK }),
];
const pauldronHalf = () => [
  P("M40 336 C36 302 70 282 130 292 L142 386 C112 398 68 398 40 376 Z", st(INK)),
  ...[318, 342, 366].map((y) => P(`M46 ${y} Q92 ${y - 10} 138 ${y + 4}`, { fill: "none", stroke: GOLD, "stroke-width": 4 })),
  s("circle", { cx: 128, cy: 300, r: 7, fill: RED, stroke: GOLD, "stroke-width": 3 }),
];
const chestHalf = () => [
  P("M200 328 L116 336 C102 382 102 432 116 482 L200 482 Z", st(GOLD)),
  scales(118, 196, 346, 470),
  P("M200 378 A36 36 0 0 0 200 450 Z", st(CREAM, 4)),
  P("M200 394 A20 20 0 0 0 200 434", { fill: "none", stroke: RED, "stroke-width": 5 }),
];

// Peças da armadura: [classe, deslocamento x, y, rotação, início, fim] (progresso 0→1 do scroll).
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

export function drawKing({ armored = true, label = "Imperador Wú, monstrinho de gosma" } = {}) {
  if (!armored) return svgRoot("0 0 400 540", label, "king bare", kingSlime());
  const pc = (name, ...kids) => s("g", { class: `pc ${name}`, "data-pc": name }, ...kids);
  return svgRoot("0 0 400 540", label, "king",
    kingSlime(),
    pc("belt",
      s("rect", { x: 98, y: 466, width: 204, height: 30, rx: 7, ...st("#b5162b") }),
      ...[118, 150, 182, 214, 246, 270].map((x) => s("rect", { x, y: 473, width: 18, height: 16, rx: 3, fill: "#2fbf8f", stroke: INK, "stroke-width": 2 }))),
    pc("chest-l", ...chestHalf()),
    pc("chest-r", mirror(...chestHalf())),
    pc("pauld-l", ...pauldronHalf()),
    pc("pauld-r", mirror(...pauldronHalf())),
    pc("mask",
      P("M108 168 C108 148 292 148 292 168 L296 262 C296 322 250 354 200 354 C150 354 104 322 104 262 Z", st(CREAM)),
      P("M126 214 L184 228 L184 240 L124 226 Z", { fill: INK }),
      P("M274 214 L216 228 L216 240 L276 226 Z", { fill: INK }),
      P("M138 252 Q160 240 184 254 Q160 262 138 252 Z", { fill: INK }),
      P("M262 252 Q240 240 216 254 Q240 262 262 252 Z", { fill: INK }),
      P("M200 240 L190 292 L210 292", { fill: "none", stroke: INK, "stroke-width": 4 }),
      s("circle", { cx: 136, cy: 292, r: 17, fill: RED }), s("circle", { cx: 264, cy: 292, r: 17, fill: RED }),
      P("M200 306 C180 302 158 314 138 336 C160 318 182 312 200 316 C218 312 240 318 262 336 C242 314 220 302 200 306 Z", { fill: INK }),
      P("M178 328 Q200 338 222 328", { fill: "none", stroke: INK, "stroke-width": 5 })),
    pc("helm-l", ...helmetHalf()),
    pc("helm-r", mirror(...helmetHalf())),
    pc("crown",
      P("M150 70 L250 70 L242 110 L158 110 Z", st(INK, 4)),
      s("rect", { x: 152, y: 86, width: 96, height: 9, fill: GOLD }),
      s("rect", { x: 104, y: 52, width: 192, height: 18, rx: 3, ...st(INK, 4) }),
      s("rect", { x: 104, y: 52, width: 192, height: 5, fill: GOLD }),
      ...beadStrings()));
}

// ---------- Elenco: forma básica ↔ monstrinho ----------
const BASIC = {
  anpu: () => [
    s("rect", { x: 58, y: 300, width: 184, height: 32, rx: 3, ...st(GOLD, 4) }),
    P("M76 316 H224", { stroke: INK, "stroke-width": 3, "stroke-dasharray": "10 8" }),
    P("M110 190 C90 230 80 270 84 302 L216 302 C220 270 210 230 190 190 Z", st(INK, 4)),
    s("rect", { x: 118, y: 238, width: 20, height: 64, rx: 9, fill: "#2b2b2b" }),
    s("rect", { x: 162, y: 238, width: 20, height: 64, rx: 9, fill: "#2b2b2b" }),
    P("M104 182 Q150 236 196 182 L190 170 Q150 216 110 170 Z", st(GOLD, 3)),
    P("M108 186 Q150 226 192 186", { fill: "none", stroke: "#2b6cff", "stroke-width": 5 }),
    P("M112 120 L98 28 L142 98 Z", st(INK, 4)), P("M114 108 L106 54 L130 98 Z", { fill: GOLD }),
    P("M188 120 L202 28 L158 98 Z", st(INK, 4)), P("M186 108 L194 54 L170 98 Z", { fill: GOLD }),
    P("M108 130 C108 94 192 94 192 130 C192 150 176 160 168 170 L160 214 C158 224 142 224 140 214 L132 170 C124 160 108 150 108 130 Z", st(INK, 4)),
    s("ellipse", { cx: 150, cy: 212, rx: 9, ry: 6, fill: "#3a3a3a" }),
    P("M116 132 Q130 120 144 134 Q130 142 116 132 Z", { fill: GOLD }), s("circle", { cx: 131, cy: 132, r: 3.4, fill: INK }),
    P("M184 132 Q170 120 156 134 Q170 142 184 132 Z", { fill: GOLD }), s("circle", { cx: 169, cy: 132, r: 3.4, fill: INK }),
    P("M144 134 L152 144 M156 134 L148 144", { stroke: GOLD, "stroke-width": 2 }),
  ],
  lua: () => [
    P("M86 150 C80 80 120 50 152 50 C190 50 222 80 216 150 C222 210 232 250 214 272 L90 272 C72 250 80 210 86 150 Z", st("#2a1a12", 4)),
    P("M66 340 C66 272 100 246 150 246 C200 246 234 272 234 340 Z", st(RED, 4)),
    P("M120 248 Q150 282 180 248", { fill: "none", stroke: INK, "stroke-width": 4 }),
    s("rect", { x: 136, y: 204, width: 28, height: 46, fill: "#b87451", stroke: INK, "stroke-width": 4 }),
    s("ellipse", { cx: 151, cy: 142, rx: 48, ry: 56, ...st("#c98b5e", 4) }),
    P("M100 132 C98 82 140 66 170 74 C200 82 206 110 202 130 C186 104 150 96 126 100 C112 104 104 118 100 132 Z", st("#2a1a12", 4)),
    P("M122 132 Q132 126 142 132 M160 132 Q170 126 180 132", { fill: "none", stroke: INK, "stroke-width": 3.5 }),
    s("ellipse", { cx: 132, cy: 148, rx: 5, ry: 7, fill: INK }), s("ellipse", { cx: 170, cy: 148, rx: 5, ry: 7, fill: INK }),
    P("M151 152 Q145 170 155 170", { fill: "none", stroke: INK, "stroke-width": 3 }),
    P("M136 184 Q151 198 166 184 Q151 189 136 184 Z", st("#c8213a", 2.5)),
    blush(122, 168, 10), blush(180, 168, 10),
    s("circle", { cx: 102, cy: 172, r: 10, fill: "none", stroke: GOLD, "stroke-width": 4 }),
    s("circle", { cx: 200, cy: 172, r: 10, fill: "none", stroke: GOLD, "stroke-width": 4 }),
  ],
  ayo: () => [
    P("M62 340 C62 270 100 244 150 244 C200 244 238 270 238 340 Z", st(GOLD, 4)),
    P("M132 254 L128 300 M168 254 L172 300", { stroke: INK, "stroke-width": 3 }),
    s("rect", { x: 134, y: 198, width: 32, height: 52, fill: "#5a3220", stroke: INK, "stroke-width": 4 }),
    P("M122 252 Q150 292 178 252", { fill: "none", stroke: GOLD, "stroke-width": 4 }),
    P("M122 252 Q150 292 178 252", { fill: "none", stroke: INK, "stroke-width": 1.5, "stroke-dasharray": "3 3" }),
    P("M104 236 C104 264 196 264 196 236", { fill: "none", stroke: INK, "stroke-width": 10 }),
    s("rect", { x: 92, y: 224, width: 20, height: 28, rx: 6, ...st(RED, 3) }),
    s("rect", { x: 188, y: 224, width: 20, height: 28, rx: 6, ...st(RED, 3) }),
    s("circle", { cx: 100, cy: 142, r: 11, ...st("#6b3e26", 4) }), s("circle", { cx: 200, cy: 142, r: 11, ...st("#6b3e26", 4) }),
    s("ellipse", { cx: 150, cy: 138, rx: 50, ry: 58, ...st("#6b3e26", 4) }),
    P("M102 116 L104 48 C104 40 196 40 196 48 L198 116 C186 100 114 100 102 116 Z", st("#121212", 4)),
    P("M102 150 C104 198 128 208 150 208 C172 208 196 198 198 150 C192 170 180 180 168 178 C160 170 140 170 132 178 C120 180 108 170 102 150 Z", { fill: "#121212" }),
    s("rect", { x: 120, y: 120, width: 24, height: 6, rx: 3, fill: "#121212" }), s("rect", { x: 156, y: 120, width: 24, height: 6, rx: 3, fill: "#121212" }),
    s("ellipse", { cx: 132, cy: 138, rx: 5, ry: 6.5, fill: INK }), s("ellipse", { cx: 168, cy: 138, rx: 5, ry: 6.5, fill: INK }),
    P("M150 144 Q144 160 154 162", { fill: "none", stroke: "#3a1a10", "stroke-width": 3 }),
    P("M136 184 Q150 196 164 184 Z", { fill: "#fff", stroke: "#3a1a10", "stroke-width": 2 }),
  ],
};

const MONSTER = {
  anpu: () => [
    P("M84 168 C72 110 76 40 96 14 C116 48 130 104 132 130 Z", st("#7a5cff")), P("M94 136 C88 98 92 64 100 46 C110 70 118 102 118 130 Z", { fill: GOLD }),
    P("M216 168 C228 110 224 40 204 14 C184 48 170 104 168 130 Z", st("#7a5cff")), P("M206 136 C212 98 208 64 200 46 C190 70 182 102 182 130 Z", { fill: GOLD }),
    slime({ cx: 150, top: 82, hw: 112, base: 300, fill: "#7a5cff", shade: "#5236c9", drips: [[-0.6, 22], [0.05, 36], [0.55, 26]] }),
    P("M72 166 L56 176 M228 164 L244 174", { stroke: GOLD, "stroke-width": 5 }),
    eye(114, 172, 27), eye(188, 170, 25),
    grin(150, 216, 40, { fang: true }),
    P("M66 264 Q150 316 234 264 L228 246 Q150 294 72 246 Z", st(GOLD, 4)),
    P("M76 258 Q150 304 224 258", { fill: "none", stroke: "#2b6cff", "stroke-width": 5 }),
  ],
  lua: () => [
    slime({ cx: 150, top: 98, hw: 108, base: 304, fill: PINK, shade: "#d63c80", drips: [[-0.55, 30], [0.1, 22], [0.6, 34]] }),
    P("M48 204 C36 112 88 58 150 58 C212 58 264 112 252 204 C246 188 240 218 230 198 C222 150 200 120 150 120 C100 120 78 150 70 198 C60 218 54 188 48 204 Z", st("#2a1a12", 4)),
    P("M98 152 l-8 -10 M110 146 l-4 -12 M196 146 l4 -12 M208 152 l8 -10", { stroke: INK, "stroke-width": 4 }),
    eye(112, 172, 24), eye(190, 172, 24),
    blush(92, 214, 13), blush(210, 214, 13),
    grin(151, 226, 36, { lips: "#c8213a" }),
    s("circle", { cx: 40, cy: 232, r: 13, fill: "none", stroke: GOLD, "stroke-width": 6 }),
    s("circle", { cx: 260, cy: 232, r: 13, fill: "none", stroke: GOLD, "stroke-width": 6 }),
  ],
  ayo: () => [
    slime({ cx: 150, top: 104, hw: 112, base: 304, fill: "#22c7b5", shade: "#159a8b", drips: [[-0.5, 34], [0.15, 24], [0.62, 30]] }),
    P("M98 146 L100 58 C100 48 200 48 200 58 L202 146 C190 128 110 128 98 146 Z", st("#121212", 4)),
    P("M184 140 C186 160 196 164 196 150", { fill: "#121212", stroke: INK, "stroke-width": 3 }),
    P("M78 184 C78 72 222 72 222 184", { fill: "none", stroke: INK, "stroke-width": 11 }),
    s("ellipse", { cx: 78, cy: 188, rx: 15, ry: 24, ...st(RED, 4) }), s("ellipse", { cx: 222, cy: 188, rx: 15, ry: 24, ...st(RED, 4) }),
    eye(120, 186, 25), eye(184, 184, 23),
    grin(152, 228, 38),
    P("M126 262 C130 290 174 290 178 262 C168 272 136 272 126 262 Z", { fill: "#121212" }),
    P("M76 276 Q150 322 224 276", { fill: "none", stroke: GOLD, "stroke-width": 7 }),
    P("M76 276 Q150 322 224 276", { fill: "none", stroke: INK, "stroke-width": 2, "stroke-dasharray": "4 4" }),
  ],
};

export const CAST = [
  { id: "anpu", name: "Anpu", basic: "estátua do Egito", monster: "chacal de gosma", lang: "es-MX", says: "¿Qué onda, güey?", tr: "E aí, mano?" },
  { id: "lua", name: "Lua", basic: "estudante de moda", monster: "gosma fashion", lang: "fr-FR", says: "C'est ouf !", tr: "Que doideira!" },
  { id: "ayo", name: "Ayo", basic: "produtor musical", monster: "gosma no beat", lang: "en-US", says: "No cap, that's fire.", tr: "Sério, isso tá demais." },
];

export function drawCast(id, name) {
  return s("svg", { viewBox: "0 0 300 340", class: `monster cast-svg ${id}`, role: "img", "aria-label": `${name}: forma básica e forma monstrinho` },
    s("g", { class: "form basic" }, ...BASIC[id]()),
    s("g", { class: "form beast" }, ...MONSTER[id]()));
}
