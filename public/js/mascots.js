// Desenha os mascotes em SVG a partir dos parâmetros `look` do catálogo.
// Pessoas são montadas em camadas: cabelo de trás → cadeira → corpo → cabeça → rosto → cabelo da frente → acessórios.
import { s } from "./dom.js";

const INK = "#141210";

export function drawMascot(look, { size = 160, label = "" } = {}) {
  const svg = s("svg", { viewBox: "0 0 200 200", width: size, height: size, class: "mascot-svg", role: "img", "aria-label": label });
  const parts = look.kind === "person" ? person(look) : look.kind === "capybara" ? capybara() : look.kind === "fox" ? fox() : owl();
  parts.forEach((p) => p && svg.append(p));
  return svg;
}

// ---------- Rosto genérico ----------
function eyes(y = 90, gap = 14, r = 4.6) {
  return s("g", { class: "m-eyes" },
    s("circle", { cx: 100 - gap, cy: y, r, fill: INK }),
    s("circle", { cx: 100 + gap, cy: y, r, fill: INK }),
    s("circle", { cx: 100 - gap + 1.6, cy: y - 1.6, r: 1.4, fill: "#fff" }),
    s("circle", { cx: 100 + gap + 1.6, cy: y - 1.6, r: 1.4, fill: "#fff" }));
}
function mouth(y = 111, w = 12, color = INK) {
  return s("g", { class: "m-mouth" },
    s("path", { d: `M${100 - w} ${y} Q100 ${y + 10} ${100 + w} ${y}`, fill: "none", stroke: color, "stroke-width": 3, "stroke-linecap": "round", class: "m-smile" }),
    s("ellipse", { cx: 100, cy: y + 3, rx: w * 0.55, ry: 5, fill: "#3a1414", class: "m-open" }));
}
function brows(y = 78, gap = 14, color = INK) {
  return s("g", {},
    s("path", { d: `M${100 - gap - 7} ${y} Q${100 - gap} ${y - 4} ${100 - gap + 7} ${y}`, stroke: color, "stroke-width": 2.6, fill: "none", "stroke-linecap": "round" }),
    s("path", { d: `M${100 + gap - 7} ${y} Q${100 + gap} ${y - 4} ${100 + gap + 7} ${y}`, stroke: color, "stroke-width": 2.6, fill: "none", "stroke-linecap": "round" }));
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, "0")).join("")}`;
}

// ---------- Pessoas ----------
function person(look) {
  const { skin, hair, hairColor: hc, top, extra = [], child } = look;
  const has = (x) => extra.includes(x);
  const headR = child ? { rx: 40, ry: 42, cy: 92 } : { rx: 37, ry: 44, cy: 88 };
  const back = [], front = [];

  switch (hair) {
    case "afro":
      back.push(s("circle", { cx: 100, cy: 72, r: 64, fill: hc }));
      front.push(s("path", { d: "M62 82 Q62 40 100 38 Q138 40 138 82 Q122 60 100 62 Q78 60 62 82Z", fill: hc }));
      break;
    case "puffs":
      back.push(s("circle", { cx: 56, cy: 52, r: 26, fill: hc }), s("circle", { cx: 144, cy: 52, r: 26, fill: hc }));
      front.push(s("path", { d: "M60 86 Q60 48 100 46 Q140 48 140 86 Q124 64 100 66 Q76 64 60 86Z", fill: hc }));
      back.push(s("circle", { cx: 70, cy: 64, r: 5, fill: "#ff3d7f" }), s("circle", { cx: 130, cy: 64, r: 5, fill: "#ff3d7f" }));
      break;
    case "locs":
      for (let i = 0; i < 9; i++) {
        const x = 54 + i * 11.5;
        back.push(s("rect", { x, y: 52, width: 10, height: 108 - Math.abs(4 - i) * 6, rx: 5, fill: i % 2 ? hc : shade(hc, 18) }));
      }
      front.push(s("path", { d: "M62 84 Q60 42 100 40 Q140 42 138 84 Q124 60 100 62 Q76 60 62 84Z", fill: hc }));
      break;
    case "curly":
      for (const [x, y, r] of [[66, 66, 14], [80, 52, 15], [98, 46, 16], [116, 50, 15], [132, 62, 14], [140, 78, 10], [60, 80, 10]]) {
        front.push(s("circle", { cx: x, cy: y, r, fill: hc }));
      }
      break;
    case "hijab":
      back.push(s("path", { d: "M44 178 Q36 92 100 34 Q164 92 156 178Z", fill: hc }));
      break;
    case "undercut":
      front.push(s("path", { d: "M62 88 Q58 72 64 64 L62 84Z", fill: shade(skin, -25) }));
      front.push(s("path", { d: "M64 76 Q60 36 106 34 Q150 36 142 72 Q124 50 96 58 Q76 62 64 76Z", fill: hc }));
      break;
    case "silverbob":
      back.push(s("path", { d: "M54 124 Q48 46 100 40 Q152 46 146 124 Q140 132 132 124 L68 124 Q60 132 54 124Z", fill: hc }));
      front.push(s("path", { d: "M62 88 Q66 46 100 44 Q134 46 138 88 Q122 64 100 68 Q78 64 62 88Z", fill: hc }));
      break;
    case "buzz":
      front.push(s("path", { d: "M64 76 Q64 44 100 42 Q136 44 136 76 Q120 58 100 58 Q80 58 64 76Z", fill: hc, opacity: 0.92 }));
      break;
    case "bun":
      back.push(s("circle", { cx: 100, cy: 34, r: 17, fill: hc }));
      front.push(s("path", { d: "M62 86 Q62 44 100 42 Q138 44 138 86 Q132 60 100 58 Q68 60 62 86Z", fill: hc }));
      front.push(s("rect", { x: 84, y: 24, width: 32, height: 4, rx: 2, fill: "#c6ff3d", transform: "rotate(-14 100 26)" }));
      break;
    case "longstraight":
      back.push(s("path", { d: "M56 82 Q56 40 100 40 Q144 40 144 82 L150 172 L50 172Z", fill: hc }));
      front.push(s("path", { d: "M60 80 Q60 42 100 42 Q140 42 140 80 L140 74 Q100 70 60 74Z", fill: hc }));
      break;
    case "wavy":
      front.push(s("path", { d: "M62 86 Q56 50 88 40 Q122 32 140 60 Q144 72 138 86 Q132 66 116 68 Q104 56 92 66 Q76 60 62 86Z", fill: hc }));
      break;
  }

  const parts = [...back];

  if (has("wheelchair")) {
    for (const cx of [34, 166]) {
      parts.push(s("circle", { cx, cy: 178, r: 30, fill: "none", stroke: INK, "stroke-width": 6 }));
      parts.push(s("circle", { cx, cy: 178, r: 5, fill: INK }));
      for (let a = 0; a < 6; a++) {
        const rad = (a * Math.PI) / 3;
        parts.push(s("line", { x1: cx, y1: 178, x2: cx + Math.cos(rad) * 28, y2: 178 + Math.sin(rad) * 28, stroke: INK, "stroke-width": 1.5 }));
      }
    }
    parts.push(s("path", { d: "M48 150 L40 120 L30 118", stroke: INK, "stroke-width": 5, fill: "none", "stroke-linecap": "round" }));
    parts.push(s("path", { d: "M152 150 L160 120 L170 118", stroke: INK, "stroke-width": 5, fill: "none", "stroke-linecap": "round" }));
  }

  const bodyTop = child ? 146 : 140;
  parts.push(s("rect", { x: 88, y: headR.cy + 30, width: 24, height: 24, fill: shade(skin, -12) }));
  parts.push(s("path", { d: `M${child ? 52 : 40} 200 C${child ? 52 : 40} ${bodyTop + 22} 68 ${bodyTop} 100 ${bodyTop} C132 ${bodyTop} ${child ? 148 : 160} ${bodyTop + 22} ${child ? 148 : 160} 200Z`, fill: top }));
  parts.push(s("path", { d: `M88 ${bodyTop} Q100 ${bodyTop + 12} 112 ${bodyTop}`, fill: "none", stroke: shade(top, -40), "stroke-width": 2 }));

  if (has("pearls")) for (let i = 0; i < 9; i++) parts.push(s("circle", { cx: 84 + i * 4, cy: bodyTop + 4 + Math.sin((i / 8) * Math.PI) * 6, r: 2.4, fill: "#fffaf0", stroke: "#cfc6b8", "stroke-width": 0.6 }));

  if (hair !== "hijab") {
    parts.push(s("circle", { cx: 100 - headR.rx, cy: headR.cy + 4, r: 8, fill: skin }));
    parts.push(s("circle", { cx: 100 + headR.rx, cy: headR.cy + 4, r: 8, fill: skin }));
  }
  parts.push(s("ellipse", { cx: 100, cy: headR.cy, rx: headR.rx, ry: headR.ry, fill: skin }));
  if (hair === "hijab") {
    parts.push(s("path", {
      d: "M100 36 C150 36 152 92 146 120 C140 146 120 150 100 150 C80 150 60 146 54 120 C48 92 50 36 100 36Z M100 52 C74 52 66 76 66 94 C66 118 82 134 100 134 C118 134 134 118 134 94 C134 76 126 52 100 52Z",
      fill: hc, "fill-rule": "evenodd",
    }));
  }

  const ey = headR.cy + 2;
  parts.push(s("ellipse", { cx: 78, cy: ey + 14, rx: 7, ry: 4, fill: "#ff6b8a", opacity: 0.28 }));
  parts.push(s("ellipse", { cx: 122, cy: ey + 14, rx: 7, ry: 4, fill: "#ff6b8a", opacity: 0.28 }));
  parts.push(brows(ey - 12, 14, hair === "silverbob" ? "#9a9a9a" : shade(hc === "#c6ff3d" ? "#3a2a20" : hc, 0)));
  parts.push(eyes(ey));
  parts.push(s("path", { d: `M100 ${ey + 4} Q96 ${ey + 14} 101 ${ey + 15}`, fill: "none", stroke: shade(skin, -45), "stroke-width": 2, "stroke-linecap": "round" }));
  if (has("freckles")) for (const [x, y] of [[76, 10], [81, 13], [72, 14], [124, 10], [119, 13], [128, 14]]) parts.push(s("circle", { cx: x, cy: ey + y, r: 1.3, fill: shade(skin, -50) }));
  if (has("beard")) parts.push(s("path", { d: `M66 ${ey + 10} Q70 ${ey + 50} 100 ${ey + 52} Q130 ${ey + 50} 134 ${ey + 10} Q128 ${ey + 40} 100 ${ey + 40} Q72 ${ey + 40} 66 ${ey + 10}Z`, fill: hc }));
  parts.push(mouth(ey + 22, 11, has("beard") ? "#f4f1ea" : INK));

  parts.push(...front);

  if (has("glasses")) {
    parts.push(s("g", { fill: "rgba(255,255,255,0.15)", stroke: INK, "stroke-width": 2.6 },
      s("rect", { x: 74, y: ey - 9, width: 22, height: 18, rx: 6 }),
      s("rect", { x: 104, y: ey - 9, width: 22, height: 18, rx: 6 }),
      s("path", { d: `M96 ${ey - 2} Q100 ${ey - 5} 104 ${ey - 2}`, fill: "none" })));
  }
  if (has("hoops")) {
    parts.push(s("circle", { cx: 100 - headR.rx, cy: headR.cy + 18, r: 8, fill: "none", stroke: "#e8b923", "stroke-width": 2.6 }));
    parts.push(s("circle", { cx: 100 + headR.rx, cy: headR.cy + 18, r: 8, fill: "none", stroke: "#e8b923", "stroke-width": 2.6 }));
  }
  if (has("piercing")) parts.push(s("circle", { cx: 121, cy: ey - 14, r: 2.2, fill: "#d8d8d8", stroke: INK, "stroke-width": 0.6 }));
  if (has("hearingaid")) {
    parts.push(s("path", { d: `M${100 + headR.rx + 2} ${headR.cy - 6} q8 2 6 12 q-1 6 -6 6`, fill: "none", stroke: "#0ea5a4", "stroke-width": 4, "stroke-linecap": "round" }));
    parts.push(s("circle", { cx: 100 + headR.rx - 1, cy: headR.cy + 6, r: 3, fill: "#0ea5a4" }));
  }
  return parts;
}

// ---------- Bichos ----------
function capybara() {
  const fur = "#a0714b", dark = "#7a5234";
  return [
    s("path", { d: "M30 200 Q30 150 100 146 Q170 150 170 200Z", fill: dark }),
    s("circle", { cx: 58, cy: 60, r: 12, fill: dark }), s("circle", { cx: 142, cy: 60, r: 12, fill: dark }),
    s("rect", { x: 42, y: 52, width: 116, height: 110, rx: 52, fill: fur }),
    s("ellipse", { cx: 100, cy: 130, rx: 40, ry: 28, fill: dark }),
    s("ellipse", { cx: 88, cy: 122, rx: 4, ry: 3, fill: "#2a1a10" }), s("ellipse", { cx: 112, cy: 122, rx: 4, ry: 3, fill: "#2a1a10" }),
    s("g", { class: "m-eyes" },
      s("path", { d: "M70 92 Q78 98 86 92", stroke: "#2a1a10", "stroke-width": 3.4, fill: "none", "stroke-linecap": "round" }),
      s("path", { d: "M114 92 Q122 98 130 92", stroke: "#2a1a10", "stroke-width": 3.4, fill: "none", "stroke-linecap": "round" })),
    mouth(140, 9, "#2a1a10"),
    s("circle", { cx: 100, cy: 44, r: 15, fill: "#ff8a1f" }),
    s("path", { d: "M100 30 q6 -10 14 -6 q-6 8 -14 6Z", fill: "#3f9b4a" }),
  ];
}

function fox() {
  const o = "#ff7a1a";
  return [
    s("path", { d: "M40 200 Q40 152 100 148 Q160 152 160 200Z", fill: "#111" }),
    s("path", { d: "M84 150 L100 172 L116 150Z", fill: "#f4f1ea" }),
    s("path", { d: "M46 34 L78 70 L52 88Z", fill: o }), s("path", { d: "M154 34 L122 70 L148 88Z", fill: o }),
    s("path", { d: "M50 42 L70 66 L56 76Z", fill: "#1a1a1a" }), s("path", { d: "M150 42 L130 66 L144 76Z", fill: "#1a1a1a" }),
    s("path", { d: "M44 92 Q48 50 100 50 Q152 50 156 92 Q160 120 100 146 Q40 120 44 92Z", fill: o }),
    s("path", { d: "M48 100 Q70 104 100 146 Q60 128 48 100Z", fill: "#fff4e8" }),
    s("path", { d: "M152 100 Q130 104 100 146 Q140 128 152 100Z", fill: "#fff4e8" }),
    eyes(94, 22, 5),
    s("ellipse", { cx: 100, cy: 124, rx: 7, ry: 5, fill: "#111" }),
    mouth(132, 8),
    s("path", { d: "M76 48 q-14 -8 -10 -18 q10 2 14 12Z M76 48 q4 -16 14 -14 q0 10 -14 14Z", fill: "#ff3d7f" }),
    s("circle", { cx: 77, cy: 46, r: 3.4, fill: "#c2185b" }),
  ];
}

function owl() {
  const b = "#6c5ce7", belly = "#d9d2ff";
  return [
    s("path", { d: "M40 200 Q36 120 100 110 Q164 120 160 200Z", fill: b }),
    s("ellipse", { cx: 100, cy: 172, rx: 36, ry: 34, fill: belly }),
    ...[[88, 160], [100, 168], [112, 160], [94, 180], [106, 180]].map(([x, y]) => s("path", { d: `M${x - 5} ${y} q5 5 10 0`, stroke: b, "stroke-width": 2, fill: "none" })),
    s("path", { d: "M52 52 L66 30 L80 52Z", fill: b }), s("path", { d: "M148 52 L134 30 L120 52Z", fill: b }),
    s("ellipse", { cx: 100, cy: 88, rx: 58, ry: 50, fill: b }),
    s("circle", { cx: 76, cy: 88, r: 22, fill: "#fff" }), s("circle", { cx: 124, cy: 88, r: 22, fill: "#fff" }),
    s("g", { class: "m-eyes" },
      s("circle", { cx: 76, cy: 88, r: 9, fill: INK }), s("circle", { cx: 124, cy: 88, r: 9, fill: INK }),
      s("circle", { cx: 79, cy: 85, r: 3, fill: "#fff" }), s("circle", { cx: 127, cy: 85, r: 3, fill: "#fff" })),
    s("g", { fill: "none", stroke: "#c6ff3d", "stroke-width": 3 },
      s("circle", { cx: 76, cy: 88, r: 24 }), s("circle", { cx: 124, cy: 88, r: 24 }), s("path", { d: "M100 86 h0" })),
    s("path", { d: "M92 106 L108 106 L100 120Z", fill: "#ffb020" }),
    s("g", { class: "m-mouth" }, s("ellipse", { cx: 100, cy: 124, rx: 5, ry: 3, fill: "#3a1414", class: "m-open" })),
  ];
}
