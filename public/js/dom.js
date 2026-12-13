// Construtor de DOM seguro: texto sempre via textContent (nunca innerHTML com dados).
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k === "value") el.value = v;
    else if (k === "checked") el.checked = v;
    else if (k === "href") el.setAttribute("href", safeUrl(v));
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

// Bloqueia javascript:, data: etc. em links.
export function safeUrl(u) {
  const s = String(u);
  if (s.startsWith("/") || s.startsWith("#")) return s;
  try {
    const parsed = new URL(s);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "#";
  } catch {
    return "#";
  }
}

const SVG_NS = "http://www.w3.org/2000/svg";
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  for (const child of children.flat(Infinity)) if (child) el.append(child);
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const clear = (el) => {
  while (el.firstChild) el.firstChild.remove();
  return el;
};

let toastTimer;
export function toast(message, kind = "info") {
  let box = $("#toast");
  if (!box) {
    box = h("div", { id: "toast", role: "status", "aria-live": "polite" });
    document.body.append(box);
  }
  box.textContent = message;
  box.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (box.className = "toast"), 3800);
}

export function icon(name) {
  const paths = {
    home: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
    chat: "M4 4h16v12H8l-4 4z",
    cards: "M6 3h12v18H6z M9 7h6 M9 11h6",
    slang: "M4 6h16 M4 12h10 M4 18h13",
    ear: "M7 10a5 5 0 1 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0 M10 10a2 2 0 0 1 4 0",
    mic: "M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z M5 11a7 7 0 0 0 14 0 M12 18v3",
    play: "M7 4l13 8-13 8z",
    video: "M3 6h13v12H3z M16 10l5-3v10l-5-3",
    face: "M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z M9 10h.01 M15 10h.01 M8.5 14.5a5 5 0 0 0 7 0",
    star: "M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z",
    user: "M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
    speaker: "M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6",
    send: "M4 12l16-8-6 16-2-6z",
    x: "M5 5l14 14 M19 5L5 19",
    plus: "M12 5v14 M5 12h14",
    fire: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-6 2 1 3 2 3-4z",
    globe: "M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z M3 12h18 M12 3c3 3 3 15 0 18 M12 3c-3 3-3 15 0 18",
    out: "M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10",
  };
  return s("svg", { viewBox: "0 0 24 24", width: 20, height: 20, fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", class: "ico" },
    s("path", { d: paths[name] || paths.star }));
}

// append que ignora null/false (o append nativo escreveria "null" na tela).
export const put = (el, ...kids) => {
  el.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
  return el;
};
