// Telas do app logado.
import { h, $, clear, toast, icon, put } from "./dom.js";
import { get, post, patch, del } from "./api.js";
import { drawMascot } from "./mascots.js";
import { speak, stopSpeaking, listen, canRecognize, canRecord, startRecording, compare, canSpeak, hasVoiceFor, listVoices, getVoicePref, setVoicePref, onVoicesChanged } from "./speech.js";
import { state, mascotOf, langInfo, planOf, loadContent, setUser, refreshUser, navigate, handleError } from "./app.js";

let xpTimer;
const syncXp = () => { clearTimeout(xpTimer); xpTimer = setTimeout(() => refreshUser().catch(() => {}), 400); };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const voiceOf = () => langInfo().voice;

// Botão "ouvir" reutilizável, anima o mascote passado (se houver).
function speakBtn(text, { rate = 1, mascotEl = null, label = "Ouvir" } = {}) {
  return h("button", {
    type: "button", class: "icon-btn", title: label, "aria-label": `${label}: ${text}`,
    onclick: () => say(text, { rate, mascotEl }),
  }, icon("speaker"));
}
function say(text, { rate = 1, mascotEl = null } = {}) {
  if (!canSpeak()) return toast("Seu navegador não tem voz sintetizada.", "error");
  return speak(text, voiceOf(), {
    rate, pitch: mascotOf().pitch,
    onstart: () => mascotEl?.classList.add("talking"),
    onend: () => mascotEl?.classList.remove("talking"),
  });
}

// Painel "Voz da IA": escolher voz, velocidade e tom (salvo neste navegador, por idioma).
export function voicePanel({ compact = false } = {}) {
  const lang = voiceOf();
  const L = langInfo();
  const pref = getVoicePref(lang);
  const select = h("select", { "aria-label": "Voz", onchange: () => setVoicePref(lang, { name: select.value }) });
  const fill = () => {
    const list = listVoices(lang);
    select.replaceChildren(
      h("option", { value: "" }, list.length ? "Automática" : "Nenhuma voz instalada para este idioma"),
      ...list.map((v) => h("option", { value: v.name, selected: v.name === getVoicePref(lang).name }, `${v.name.replace(/^Microsoft |^Google /, "")} · ${v.lang}${v.localService ? "" : " · online"}`)));
  };
  fill();
  const off = onVoicesChanged(fill);
  const obs = new MutationObserver(() => { if (!select.isConnected) { off(); obs.disconnect(); } });
  queueMicrotask(() => obs.observe(document.body, { childList: true, subtree: true }));
  const rateOut = h("output", {}, `${pref.rate.toFixed(2)}×`);
  const pitchOut = h("output", {}, pref.pitch === null ? "do mascote" : pref.pitch.toFixed(2));
  const rate = h("input", { type: "range", min: "0.6", max: "1.5", step: "0.05", value: String(pref.rate), "aria-label": "Velocidade",
    oninput: (e) => { setVoicePref(lang, { rate: +e.target.value }); rateOut.textContent = `${(+e.target.value).toFixed(2)}×`; } });
  const pitch = h("input", { type: "range", min: "0.5", max: "1.6", step: "0.05", value: String(pref.pitch ?? mascotOf().pitch ?? 1), "aria-label": "Tom",
    oninput: (e) => { setVoicePref(lang, { pitch: +e.target.value }); pitchOut.textContent = (+e.target.value).toFixed(2); } });
  const sample = { en: "Hey, nice to meet you. Ready to practice?", es: "¡Hola! Encantado. ¿Practicamos?", fr: "Salut, enchanté. On s'entraîne ?", it: "Ciao, piacere! Facciamo pratica?", de: "Hallo, freut mich. Wollen wir üben?" }[state.user.lang] || "Hello!";
  return h("div", { class: `voice-panel ${compact ? "compact" : ""}` },
    compact ? h("p", { class: "kicker" }, `Voz da IA · ${L.name}`) : h("p", { class: "muted small" }, `Escolha como a IA fala ${L.name.toLowerCase()}. Fica salvo neste navegador, separado por idioma.`),
    h("label", {}, "Voz", select),
    h("label", {}, h("span", {}, "Velocidade ", rateOut), rate),
    h("label", {}, h("span", {}, "Tom ", pitchOut), pitch),
    h("div", { class: "row" },
      h("button", { type: "button", class: "btn small", onclick: () => say(sample) }, icon("speaker"), " Testar voz"),
      h("button", { type: "button", class: "link", onclick: () => {
        setVoicePref(lang, { name: "", rate: 1, pitch: null });
        select.value = ""; rate.value = "1"; pitch.value = String(mascotOf().pitch ?? 1);
        rateOut.textContent = "1.00×"; pitchOut.textContent = "do mascote";
      } }, "restaurar")),
    !compact ? h("p", { class: "muted small" }, "As vozes vêm do seu sistema e do navegador. No Windows, dá para instalar mais em Configurações › Hora e idioma › Fala.") : null);
}

function addCard(front, back) {
  return post("/api/srs/cards", { lang: state.user.lang, front: front.slice(0, 200), back: back.slice(0, 300) })
    .then(() => toast("Adicionado ao Memorizar ✦", "ok"))
    .catch(handleError);
}

function pageHead(kicker, title, sub) {
  return h("header", { class: "page-head" }, h("p", { class: "kicker" }, kicker), h("h1", {}, title), sub ? h("p", { class: "lede" }, sub) : null);
}

function voiceNotice() {
  if (canSpeak() && !hasVoiceFor(voiceOf())) {
    return h("p", { class: "notice" }, `Seu sistema não tem uma voz em ${langInfo().name} instalada; o áudio pode sair com sotaque. No Windows: Configurações › Hora e idioma › Fala › Adicionar vozes.`);
  }
  return null;
}

// ================= HOJE =================
export async function homeView() {
  const u = state.user;
  const m = mascotOf();
  const [content, srs] = await Promise.all([loadContent(), get(`/api/srs/${u.lang}`)]);
  const slang = pick(content.slang);
  const pct = Math.min(100, Math.round((u.today.xp / u.dailyGoal) * 100));
  const fig = h("div", { class: "home-mascot" }, drawMascot(m.look, { size: 190, label: m.name }));
  const hello = { en: "Hey", es: "¡Hola", fr: "Salut", it: "Ciao", de: "Hey" }[u.lang];

  return h("div", { class: "home" },
    h("section", { class: "home-hero" },
      fig,
      h("div", { class: "bubble big" },
        h("p", { class: "kicker" }, `${m.name} · gíria do dia`),
        h("h2", { class: "serif" }, slang.term, " ", speakBtn(slang.example, { mascotEl: fig })),
        h("p", {}, slang.meaning),
        h("p", { class: "example" }, `“${slang.example}”`),
        h("p", { class: "muted" }, slang.exampleTr),
        h("div", { class: "row" },
          h("button", { class: "btn small", type: "button", onclick: () => addCard(slang.term, `${slang.meaning} — “${slang.example}”`) }, "+ memorizar"),
          h("a", { class: "btn small ghost", href: "#/conversa" }, "Praticar conversando")))),
    h("h1", { class: "greet serif" }, `${hello}, ${u.name.split(" ")[0]}${u.lang === "es" ? "!" : "."}`),
    h("section", { class: "tiles" },
      tile("Meta de hoje", `${u.today.xp}/${u.dailyGoal} xp`, h("div", { class: "bar" }, h("span", { class: "bar-fill", style: null, dataset: { pct } }))),
      tile("Sequência", `${u.streak} ${u.streak === 1 ? "dia" : "dias"}`, h("p", { class: "muted" }, u.streak ? "Não quebre a corrente." : "Comece hoje.")),
      tile("Revisões", `${srs.stats.due} pendentes`, h("a", { href: "#/memorizar", class: "link" }, "Revisar agora →")),
      tile("Mensagens IA", `${u.today.ai}/${u.today.aiLimit}`, h("p", { class: "muted" }, `Plano ${planOf().name}`))),
    h("section", { class: "quick" },
      [
        ["conversa", "Conversar", "chat", `Bata um papo com ${m.name}`],
        ["ouvir", "Listening", "ear", "Ditado com fala real"],
        ["pronuncia", "Pronúncia", "mic", "Repita e receba nota"],
        ["girias", "Gírias", "slang", `${content.slang.length} gírias de ${langInfo().name}`],
        ["videos", "Vídeos", "video", "Recomendações do dia"],
      ].map(([r, t, ic, d]) => h("a", { class: "quick-card", href: `#/${r}` }, icon(ic), h("b", {}, t), h("span", {}, d)))),
  );
}
function tile(label, value, extra) {
  return h("article", { class: "tile" }, h("p", { class: "kicker" }, label), h("p", { class: "tile-value serif" }, value), extra);
}
// Barras de progresso: largura via CSSOM (permitido pela CSP, sem style inline no HTML).
new MutationObserver(() => {
  for (const el of document.querySelectorAll(".bar-fill[data-pct]")) {
    const pct = el.dataset.pct;
    delete el.dataset.pct;
    requestAnimationFrame(() => {
      if (el.dataset.axis === "y") el.style.height = `${pct}%`;
      else el.style.width = `${pct}%`;
    });
  }
}).observe(document.documentElement, { childList: true, subtree: true });

// ================= CONVERSA =================
const chats = {}; // histórico por idioma, em memória
export async function chatView() {
  const u = state.user;
  const m = mascotOf();
  const plan = planOf();
  const key = u.lang;
  chats[key] ||= { mode: "livre", scenario: "cafe", items: [], autoSpeak: true };
  const chat = chats[key];
  const L = langInfo();

  const fig = h("div", { class: "chat-mascot" }, drawMascot(m.look, { size: 120, label: m.name }));
  const log = h("div", { class: "chat-log", role: "log", "aria-live": "polite" });
  const counter = h("span", { class: "muted small" }, `${u.today.ai}/${u.today.aiLimit} hoje`);
  const input = h("textarea", { rows: 2, maxlength: 1000, placeholder: `Escreva em ${L.native} (ou em português, que eu te ajudo)…`, "aria-label": "Sua mensagem" });
  const sendBtn = h("button", { class: "btn", type: "submit", "aria-label": "Enviar" }, icon("send"));
  let busy = false;

  const modes = h("div", { class: "pills", role: "tablist" },
    Object.entries(state.catalog.modes).map(([id, md]) => {
      const locked = !plan.modes.includes(id);
      return h("button", {
        type: "button", role: "tab", class: `pill ${chat.mode === id ? "on" : ""} ${locked ? "locked" : ""}`, "aria-selected": String(chat.mode === id), title: md.hint,
        onclick: () => {
          if (locked) return toast(`“${md.name}” está nos planos Atelier/Couture.`, "info");
          chat.mode = id;
          chat.items = [];
          navigate("#/conversa");
        },
      }, md.name, locked ? " ✦" : "");
    }));
  const scenarioNames = { cafe: "Café", aeroporto: "Aeroporto", entrevista: "Entrevista", medico: "Médico", date: "Date", festa: "Festa", mercado: "Feira", hotel: "Hotel" };
  const scenario = chat.mode === "situacoes"
    ? h("select", { "aria-label": "Situação", onchange: (e) => { chat.scenario = e.target.value; chat.items = []; navigate("#/conversa"); } },
        state.catalog.scenarios.map((sc) => h("option", { value: sc, selected: sc === chat.scenario }, scenarioNames[sc])))
    : null;

  function renderItem(item) {
    if (item.role === "user") {
      const box = h("div", { class: "msg me" }, h("p", {}, item.text));
      if (item.corrections?.length) {
        box.append(h("div", { class: "fix" }, h("p", { class: "kicker" }, "Correção"),
          item.corrections.map((c) => h("div", { class: "fix-item" },
            h("p", {}, h("s", {}, c.original), " → ", h("b", {}, c.fixed), " ", speakBtn(c.fixed)),
            h("p", { class: "muted" }, c.why)))));
      } else if (item.checked) box.append(h("p", { class: "ok-mark" }, "✓ natural"));
      return box;
    }
    const tr = h("p", { class: "tr", hidden: true }, item.translation);
    return h("div", { class: "msg bot" },
      h("p", { class: "bot-text" }, item.reply),
      h("div", { class: "msg-tools" },
        speakBtn(item.reply, { mascotEl: fig }),
        speakBtn(item.reply, { mascotEl: fig, rate: 0.7, label: "Ouvir devagar" }),
        h("button", { type: "button", class: "link", onclick: () => (tr.hidden = !tr.hidden) }, "traduzir")),
      tr,
      item.tip ? h("p", { class: "tip" }, "✦ ", item.tip) : null,
      item.words?.length ? h("div", { class: "words" }, item.words.map((w) =>
        h("button", { type: "button", class: "word", title: "Adicionar ao Memorizar", onclick: () => addCard(w.term, w.meaning) }, h("b", {}, w.term), " ", w.meaning, " +"))) : null);
  }
  function renderLog() {
    clear(log);
    if (!chat.items.length) {
      const opener = {
        livre: `Oi! Eu sou ${m.name}. Manda um “oi” em ${L.native} e bora conversar.`,
        girias: `Hoje é dia de gíria! Me pergunte como a galera fala alguma coisa em ${L.native}.`,
        situacoes: `Vamos encenar: ${scenarioNames[chat.scenario]}. Você começa!`,
        sotaques: `Pergunte como algo é dito em diferentes países que falam ${L.native}.`,
      }[chat.mode];
      log.append(h("div", { class: "msg bot intro" }, h("p", {}, opener)));
    }
    chat.items.forEach((it) => log.append(renderItem(it)));
    log.scrollTop = log.scrollHeight;
  }

  async function send(text, voice = false) {
    text = text.trim();
    if (!text || busy) return;
    busy = true;
    sendBtn.disabled = true;
    const mine = { role: "user", text };
    chat.items.push(mine);
    renderLog();
    const typing = h("div", { class: "msg bot typing" }, h("span"), h("span"), h("span"));
    log.append(typing);
    log.scrollTop = log.scrollHeight;
    const history = chat.items.slice(-20).map((it) => ({ role: it.role, text: (it.role === "user" ? it.text : it.reply).slice(0, 1000) }));
    try {
      const r = await post("/api/chat", { lang: u.lang, mode: chat.mode, scenario: chat.mode === "situacoes" ? chat.scenario : undefined, voice, history });
      mine.corrections = r.corrections;
      mine.checked = !r.offline;
      chat.items.push({ role: "assistant", reply: r.reply, translation: r.translation, tip: r.tip, words: r.words });
      state.user.today.ai = r.today.ai;
      counter.textContent = `${r.today.ai}/${r.today.aiLimit} hoje`;
      renderLog();
      syncXp();
      if (chat.autoSpeak) say(r.reply, { mascotEl: fig });
    } catch (err) {
      chat.items.pop();
      renderLog();
      input.value = text;
      handleError(err);
    } finally {
      busy = false;
      sendBtn.disabled = false;
    }
  }

  const mic = canRecognize()
    ? h("button", {
        type: "button", class: "btn ghost", "aria-label": "Falar",
        onclick: async (e) => {
          const b = e.currentTarget;
          b.classList.add("rec");
          stopSpeaking();
          try {
            const heard = await listen(L.voice);
            if (heard) send(heard, true);
            else toast("Não ouvi nada. Tente de novo.");
          } catch (err) {
            toast(err.message === "not-allowed" ? "Permita o microfone no navegador." : "Não consegui ouvir.", "error");
          } finally {
            b.classList.remove("rec");
          }
        },
      }, icon("mic"))
    : null;

  const form = h("form", { class: "composer", onsubmit: (e) => { e.preventDefault(); const t = input.value; input.value = ""; send(t); } }, input, mic, sendBtn);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  const auto = h("label", { class: "toggle" }, h("input", { type: "checkbox", checked: chat.autoSpeak, onchange: (e) => (chat.autoSpeak = e.target.checked) }), " falar respostas em voz alta");

  renderLog();
  return h("div", { class: "chat" },
    h("aside", { class: "chat-side" },
      fig,
      h("h2", { class: "serif" }, m.name),
      h("p", { class: "muted" }, m.who),
      h("p", { class: "small" }, `Jeito: ${m.vibe}`),
      h("a", { href: "#/mascotes", class: "link" }, "trocar mascote"),
      h("hr"),
      auto,
      h("details", { class: "voice-details" }, h("summary", {}, "Voz da IA"), voicePanel({ compact: true })),
      counter,
      !canRecognize() ? h("p", { class: "notice small" }, "Ditado por voz não é suportado neste navegador (o Firefox ainda não tem reconhecimento de fala). Digite normalmente — ou use Chrome/Edge para falar.") : null),
    h("section", { class: "chat-main" },
      h("div", { class: "chat-head" }, modes, scenario, h("button", { type: "button", class: "link", onclick: () => { chat.items = []; renderLog(); } }, "nova conversa")),
      voiceNotice(),
      log,
      form));
}

// ================= MEMORIZAR =================
export async function srsView() {
  const u = state.user;
  const data = await get(`/api/srs/${u.lang}`);
  const queue = [...data.due];
  const stage = h("div", { class: "srs-stage" });
  let showing = false;

  function next() {
    clear(stage);
    showing = false;
    const card = queue[0];
    if (!card) {
      stage.append(h("div", { class: "done" }, h("p", { class: "serif big" }, "Tudo revisado ✦"), h("p", { class: "muted" }, "Volte amanhã: novas frases chegam todo dia (10 por idioma).")));
      return;
    }
    const back = h("div", { class: "card-back", hidden: true }, h("p", {}, card.back));
    const grades = h("div", { class: "grades", hidden: true },
      [["Errei", 0, "1"], ["Difícil", 1, "2"], ["Bom", 2, "3"], ["Fácil", 3, "4"]].map(([t, g, k]) =>
        h("button", { type: "button", class: `btn g${g}`, onclick: () => grade(card, g) }, t, h("kbd", {}, k))));
    const reveal = h("button", { type: "button", class: "btn wide", onclick: show }, "Mostrar resposta ", h("kbd", {}, "espaço"));
    function show() {
      showing = true;
      back.hidden = false;
      grades.hidden = false;
      reveal.hidden = true;
    }
    stage.append(
      h("p", { class: "muted small" }, `${queue.length} para revisar · ${card.custom ? "seu cartão" : card.reps ? "revisão" : "novo"}`),
      h("div", { class: "flash" }, h("p", { class: "card-front serif" }, card.front), speakBtn(card.front), back),
      reveal, grades);
    stage._show = show;
  }
  async function grade(card, g) {
    try {
      await post("/api/srs/review", { id: card.id, grade: g });
      queue.shift();
      if (g === 0) queue.push(card); // volta no fim da fila
      syncXp();
      next();
    } catch (e) { handleError(e); }
  }
  const onKey = (e) => {
    if (!document.body.contains(stage)) return document.removeEventListener("keydown", onKey);
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
    if (e.code === "Space" && !showing && stage._show) { e.preventDefault(); stage._show(); }
    else if (showing && ["1", "2", "3", "4"].includes(e.key)) grade(queue[0], Number(e.key) - 1);
  };
  document.addEventListener("keydown", onKey);
  next();

  const front = h("input", { maxlength: 200, required: true, placeholder: `Frase em ${langInfo().native}` });
  const backIn = h("input", { maxlength: 300, required: true, placeholder: "Significado em português" });
  const customList = h("ul", { class: "custom-list" },
    data.custom.map((c) => h("li", {}, h("b", {}, c.front), h("span", {}, c.back),
      h("button", { type: "button", class: "icon-btn", "aria-label": `Excluir ${c.front}`, onclick: async (e) => {
        try { await del(`/api/srs/cards/${c.id}`); e.target.closest("li").remove(); } catch (err) { handleError(err); }
      } }, icon("x")))));

  return h("div", { class: "srs" },
    pageHead("Memorização", "Lembrar sem decorar.", "Repetição espaçada: quanto melhor você lembra, mais tempo a frase demora a voltar."),
    h("div", { class: "tiles small" },
      tile("Na sua coleção", String(data.stats.total), null), tile("Dominadas", String(data.stats.mastered), null), tile("Seus cartões", `${data.stats.custom}/${planOf().customCards}`, null)),
    stage,
    h("section", { class: "panel" }, h("h2", {}, "Criar cartão"),
      h("form", { class: "inline-form", onsubmit: async (e) => {
        e.preventDefault();
        await addCard(front.value, backIn.value);
        navigate("#/memorizar");
      } }, front, backIn, h("button", { class: "btn", type: "submit" }, "Adicionar"))),
    data.custom.length ? h("section", { class: "panel" }, h("h2", {}, "Seus cartões"), customList) : null);
}

// ================= GÍRIAS =================
export async function slangView() {
  const content = await loadContent();
  let tab = "girias";
  const list = h("div", { class: "slang-list" });
  const search = h("input", { type: "search", placeholder: "Buscar gíria, região…", "aria-label": "Buscar" });

  function renderList() {
    clear(list);
    const qv = search.value.toLowerCase();
    if (tab === "girias") {
      content.slang
        .filter((s) => !qv || [s.term, s.meaning, s.tag].some((x) => x.toLowerCase().includes(qv)))
        .forEach((s) => list.append(h("article", { class: "slang" },
          h("div", { class: "slang-top" }, h("h3", { class: "serif" }, s.term), h("span", { class: `tag ${s.careful ? "warn" : ""}` }, s.careful ? `⚠ ${s.tag}` : s.tag)),
          h("p", { class: "meaning" }, s.meaning),
          h("p", { class: "example" }, `“${s.example}” `, speakBtn(s.example), speakBtn(s.example, { rate: 0.7, label: "Devagar" })),
          h("p", { class: "muted" }, s.exampleTr),
          h("div", { class: "row" }, h("button", { type: "button", class: "btn small", onclick: () => addCard(s.term, `${s.meaning} — “${s.example}”`) }, "+ memorizar")))));
    } else {
      content.real.forEach((r) => list.append(h("article", { class: "real" },
        h("div", { class: "real-col" }, h("p", { class: "kicker" }, "Gramática"), h("p", { class: "formal" }, r.formal, " ", speakBtn(r.formal))),
        h("div", { class: "real-arrow", "aria-hidden": "true" }, "→"),
        h("div", { class: "real-col" }, h("p", { class: "kicker" }, "Como falam"), h("p", { class: "spoken serif" }, r.spoken, " ", speakBtn(r.spoken))),
        h("p", { class: "muted note" }, r.note))));
    }
    if (!list.children.length) list.append(h("p", { class: "empty" }, "Nada encontrado."));
  }
  search.addEventListener("input", renderList);
  const tabs = h("div", { class: "pills" },
    [["girias", "Gírias"], ["real", "Fala real"]].map(([id, t]) => h("button", { type: "button", class: `pill ${tab === id ? "on" : ""}`, onclick: (e) => {
      tab = id;
      tabs.querySelectorAll(".pill").forEach((p) => p.classList.remove("on"));
      e.currentTarget.classList.add("on");
      search.hidden = id !== "girias";
      renderList();
    } }, t)));
  renderList();
  return h("div", {},
    pageHead("Gírias & fala real", `O ${langInfo().name} das ruas.`, "O que ninguém te ensina na escola: gírias por região e como as frases realmente saem na fala rápida. ⚠ = use com cuidado."),
    voiceNotice(),
    h("div", { class: "toolbar" }, tabs, search, h("a", { class: "btn small ghost", href: "#/conversa" }, "praticar com o mascote")),
    list);
}

// ================= LISTENING =================
export async function listeningView() {
  const content = await loadContent();
  const plan = planOf();
  let level = "todos";
  let current = null;
  const area = h("div", { class: "dictation" });

  function pool() {
    return content.listening.filter((x) => level === "todos" || x.level === level);
  }
  function round() {
    current = pick(pool());
    clear(area);
    const answer = h("input", { class: "big-input", autocomplete: "off", spellcheck: "false", placeholder: "Digite o que você ouviu…", "aria-label": "O que você ouviu" });
    const result = h("div", { class: "result" });
    const slow = h("button", {
      type: "button", class: `btn ghost ${plan.slowListening ? "" : "locked"}`,
      onclick: () => (plan.slowListening ? say(current.text, { rate: 0.6 }) : toast("Câmera lenta: planos Atelier e Couture.", "info")),
    }, "🐢 devagar", plan.slowListening ? "" : " ✦");
    const check = async () => {
      if (!answer.value.trim()) return;
      const r = compare(current.text, answer.value, { ignoreAccents: true });
      clear(result).append(
        h("p", { class: "score serif" }, `${r.score}%`),
        h("p", { class: "words-check" }, r.words.map((w) => h("span", { class: w.ok ? "hit" : "miss" }, w.w, " "))),
        h("p", {}, h("b", {}, current.text)),
        h("p", { class: "muted" }, current.tr),
        h("button", { type: "button", class: "btn", onclick: round }, "Próxima →"));
      post("/api/xp", { kind: "listening", ok: r.score >= 80 }).then(syncXp).catch(() => {});
    };
    answer.addEventListener("keydown", (e) => e.key === "Enter" && check());
    area.append(
      h("div", { class: "row" },
        h("button", { type: "button", class: "btn big", onclick: () => say(current.text) }, icon("play"), " Ouvir"),
        slow,
        h("span", { class: "tag" }, current.level)),
      answer,
      h("div", { class: "row" }, h("button", { type: "button", class: "btn", onclick: check }, "Conferir"), h("button", { type: "button", class: "link", onclick: round }, "pular")),
      result);
    setTimeout(() => say(current.text), 300);
  }
  const levels = h("div", { class: "pills" },
    ["todos", ...state.catalog.levels].map((lv) => h("button", { type: "button", class: `pill ${lv === level ? "on" : ""}`, onclick: (e) => {
      level = lv;
      levels.querySelectorAll(".pill").forEach((p) => p.classList.remove("on"));
      e.currentTarget.classList.add("on");
      round();
    } }, lv === "intermediario" ? "intermediário" : lv === "avancado" ? "avançado" : lv)));
  round();
  return h("div", {},
    pageHead("Listening", "Treine o ouvido.", "Ditado com frases do jeito que os nativos falam — contrações, gírias e tudo. Acentos não contam ponto."),
    voiceNotice(), levels, area);
}

// ================= PRONÚNCIA =================
export async function pronunciationView() {
  const content = await loadContent();
  const plan = planOf();
  const m = mascotOf();
  const sentences = [...content.listening.map((x) => ({ text: x.text, tr: x.tr })), ...content.slang.map((x) => ({ text: x.example, tr: x.exampleTr }))];
  const fig = h("div", { class: "pron-mascot" }, drawMascot(m.look, { size: 110, label: m.name }));
  const area = h("div", { class: "pron" });
  let current;

  function round() {
    current = pick(sentences);
    clear(area);
    const result = h("div", { class: "result" });
    const target = h("p", { class: "target serif" }, current.text);

    const recognize = h("button", {
      type: "button", class: "btn big",
      onclick: async (e) => {
        const b = e.currentTarget;
        b.classList.add("rec");
        b.lastChild.textContent = " Ouvindo…";
        try {
          const heard = await listen(langInfo().voice);
          const r = compare(current.text, heard, { ignoreAccents: true });
          showScore(result, r, heard);
          post("/api/xp", { kind: "pronuncia", ok: r.score >= 80 }).then(syncXp).catch(() => {});
        } catch (err) {
          toast(err.message === "not-allowed" ? "Permita o microfone." : "Não consegui ouvir. Tente de novo.", "error");
        } finally {
          b.classList.remove("rec");
          b.lastChild.textContent = " Falar";
        }
      },
    }, icon("mic"), h("span", {}, " Falar"));

    let stopRec = null;
    const record = h("button", {
      type: "button", class: "btn big ghost",
      onclick: async (e) => {
        const b = e.currentTarget;
        if (!stopRec) {
          try {
            stopRec = await startRecording();
            b.classList.add("rec");
            b.lastChild.textContent = " Parar";
          } catch {
            toast("Permita o microfone no navegador.", "error");
          }
          return;
        }
        const url = await stopRec();
        stopRec = null;
        b.classList.remove("rec");
        b.lastChild.textContent = " Gravar";
        clear(result).append(
          h("p", { class: "kicker" }, "Compare: nativo × você"),
          h("div", { class: "row" },
            h("button", { type: "button", class: "btn ghost", onclick: () => say(current.text, { mascotEl: fig }) }, "▶ nativo"),
            h("audio", { controls: true, src: url })),
          h("p", { class: "muted small" }, "Ouça os dois. Parecido? Marque e ganhe XP."),
          h("div", { class: "row" },
            h("button", { type: "button", class: "btn", onclick: () => { post("/api/xp", { kind: "pronuncia", ok: true }).then(syncXp).catch(() => {}); round(); } }, "Ficou parecido ✓"),
            h("button", { type: "button", class: "btn ghost", onclick: () => { post("/api/xp", { kind: "pronuncia", ok: false }).then(syncXp).catch(() => {}); } }, "Preciso treinar")));
      },
    }, icon("mic"), h("span", {}, " Gravar"));

    put(area,
      h("div", { class: "pron-top" }, fig,
        h("div", {}, h("p", { class: "kicker" }, "Repita"), target, h("p", { class: "muted" }, current.tr),
          h("div", { class: "row" },
            h("button", { type: "button", class: "btn ghost", onclick: () => say(current.text, { mascotEl: fig }) }, icon("speaker"), " Ouvir"),
            h("button", { type: "button", class: "btn ghost", onclick: () => say(current.text, { mascotEl: fig, rate: 0.65 }) }, "devagar")))),
      h("div", { class: "row" }, canRecognize() ? recognize : null, canRecord() ? record : null, h("button", { type: "button", class: "link", onclick: round }, "outra frase")),
      !canRecognize() ? h("p", { class: "notice small" }, "Nota automática por palavra funciona no Chrome/Edge (o Firefox não tem reconhecimento de fala). Aqui você grava e compara com o nativo.") : null,
      result);
  }

  function showScore(box, r, heard) {
    const detailed = plan.slowListening && state.user.plan === "pro";
    clear(box).append(
      h("p", { class: "score serif" }, `${r.score}%`),
      h("p", { class: "words-check" }, r.words.map((w) => h("span", { class: w.ok ? "hit" : "miss" }, w.w, " "))),
      h("p", { class: "muted small" }, `Eu ouvi: “${heard || "…"}”`),
      detailed
        ? h("div", { class: "detail" }, h("p", { class: "kicker" }, "Relatório Couture — toque para ouvir cada palavra que faltou"),
            h("div", { class: "words" }, r.words.filter((w) => !w.ok).map((w) => h("button", { type: "button", class: "word", onclick: () => say(w.w, { rate: 0.6 }) }, "🔊 ", w.w))))
        : h("p", { class: "muted small" }, "Relatório palavra por palavra com áudio: plano Couture ✦"),
      h("button", { type: "button", class: "btn", onclick: round }, "Próxima →"));
  }

  round();
  return h("div", {}, pageHead("Pronúncia", "Solta a voz.", "Ouça o nativo, repita e veja quais palavras saíram certas."), voiceNotice(), area);
}

// ================= VÍDEOS =================
export async function videosView() {
  const content = await loadContent();
  let kind = "todos";
  const grid = h("div", { class: "video-grid" });
  const kinds = ["todos", ...new Set(content.videos.map((v) => v.kind))];

  function renderGrid() {
    clear(grid);
    content.videos.filter((v) => kind === "todos" || v.kind === kind).forEach((v) => {
      if (v.youtubeId) {
        const frame = h("button", { type: "button", class: "thumb", "aria-label": `Assistir ${v.title}`, onclick: (e) => {
          // Só carrega o player (e cookies do YouTube) quando o usuário clica — privacidade.
          e.currentTarget.replaceWith(h("iframe", {
            src: `https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&rel=0`,
            title: v.title, allow: "autoplay; encrypted-media; picture-in-picture", allowfullscreen: true,
            referrerpolicy: "strict-origin-when-cross-origin", sandbox: "allow-scripts allow-same-origin allow-presentation allow-popups",
          }));
        } }, h("img", { src: `https://i.ytimg.com/vi/${v.youtubeId}/hqdefault.jpg`, alt: "", loading: "lazy" }), h("span", { class: "play" }, icon("play")));
        grid.append(h("article", { class: "video" }, frame, h("h3", {}, v.title), h("p", { class: "muted small" }, `${v.kind} · ${v.level}`)));
      } else {
        grid.append(h("a", { class: "video search", href: v.url, target: "_blank", rel: "noopener noreferrer" },
          h("div", { class: "thumb ph" }, icon("video"), h("span", {}, "YouTube")),
          h("h3", {}, v.title), h("p", { class: "muted small" }, `${v.kind} · ${v.level} · abre no YouTube ↗`)));
      }
    });
  }
  const pills = h("div", { class: "pills" }, kinds.map((k) => h("button", { type: "button", class: `pill ${k === kind ? "on" : ""}`, onclick: (e) => {
    kind = k;
    pills.querySelectorAll(".pill").forEach((p) => p.classList.remove("on"));
    e.currentTarget.classList.add("on");
    renderGrid();
  } }, k)));
  renderGrid();
  return h("div", {}, pageHead("Vídeos", "Assista como nativo.", "Entrevistas de rua, séries e canais com fala real. Dica: ative a legenda no idioma, não em português."), pills, grid);
}

// ================= MASCOTES =================
export async function mascotsView() {
  const greet = { en: "Hey! Ready to practice?", es: "¡Hola! ¿Listo para practicar?", fr: "Salut ! On s'entraîne ?", it: "Ciao! Pronto a esercitarti?", de: "Hey! Bereit zum Üben?" }[state.user.lang];
  return h("div", {},
    pageHead("Mascotes", "Quem vai te ensinar?", "Cada mascote tem personalidade e voz própria. Todos disponíveis em todos os planos."),
    h("div", { class: "mascot-grid" }, state.catalog.mascots.map((m) => {
      const fig = h("div", { class: "mg-fig" }, drawMascot(m.look, { size: 150, label: m.name }));
      const on = m.id === state.user.mascot;
      return h("article", { class: `mascot-card ${on ? "on" : ""}` },
        fig,
        h("h3", { class: "serif" }, m.name),
        h("p", { class: "small" }, m.who),
        h("p", { class: "muted small" }, m.vibe),
        h("div", { class: "row" },
          h("button", { type: "button", class: "icon-btn", "aria-label": `Ouvir ${m.name}`, onclick: () => speak(greet, voiceOf(), {
            pitch: m.pitch, onstart: () => fig.classList.add("talking"), onend: () => fig.classList.remove("talking"),
          }) }, icon("speaker")),
          h("button", { type: "button", class: `btn small ${on ? "ghost" : ""}`, disabled: on, onclick: async () => {
            try {
              const r = await patch("/api/me", { mascot: m.id });
              setUser(r.user);
              toast(`${m.name} agora é seu mascote ✦`, "ok");
              navigate("#/mascotes");
            } catch (e) { handleError(e); }
          } }, on ? "Escolhido" : "Escolher")));
    })));
}

// ================= PLANOS =================
export function planCards(current) {
  const fmt = (c) => (c === 0 ? "Grátis" : `R$ ${(c / 100).toFixed(2).replace(".", ",")}`);
  return h("div", { class: "plan-grid" }, Object.entries(state.catalog.plans).map(([id, p]) =>
    h("article", { class: `plan p-${id} ${current === id ? "current" : ""}` },
      h("p", { class: "kicker" }, p.tagline),
      h("h3", { class: "serif" }, p.name),
      h("p", { class: "price" }, fmt(p.price), p.price ? h("small", {}, "/mês") : null),
      h("ul", {}, p.perks.map((perk) => h("li", {}, perk))),
      current === null
        ? h("a", { class: "btn wide", href: "#/criar" }, "Começar")
        : current === id
          ? h("button", { class: "btn wide ghost", disabled: true, type: "button" }, "Seu plano")
          : h("button", { class: "btn wide", type: "button", onclick: () => checkout(id) }, id === "free" ? "Voltar ao grátis" : `Assinar ${p.name}`))));
}
async function checkout(plan) {
  try {
    const r = await post("/api/plan/checkout", { plan });
    setUser(r.user);
    state.content = {};
    toast(`Plano ${state.catalog.plans[plan].name} ativado ✦`, "ok");
    navigate("#/planos");
  } catch (e) { handleError(e); }
}
export async function plansView() {
  const u = state.user;
  return h("div", {},
    pageHead("Planos", "Escolha seu ritmo.", u.planUntil ? `Seu plano vale até ${new Date(u.planUntil).toLocaleDateString("pt-BR")}.` : null),
    state.catalog.payments === "demo" ? h("p", { class: "notice" }, "Modo demonstração: a troca de plano é imediata e sem cobrança. Para cobrar de verdade, integre um provedor de pagamento (veja o README).") : null,
    planCards(u.plan),
    h("p", { class: "muted small" }, "*Limite técnico de 5.000 cartões para manter o app rápido."));
}

// ================= CONTA =================
export async function accountView() {
  const u = state.user;
  const sessions = (await get("/api/me/sessions")).sessions;

  const profile = h("form", { class: "stack", onsubmit: async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    try {
      const r = await patch("/api/me", { name: d.name, level: d.level, dailyGoal: Number(d.dailyGoal) });
      setUser(r.user);
      toast("Perfil salvo.", "ok");
    } catch (err) { handleError(err); }
  } },
    h("label", {}, "Nome", h("input", { name: "name", value: u.name, minlength: 2, maxlength: 60, required: true })),
    h("label", {}, "Nível", h("select", { name: "level" }, state.catalog.levels.map((lv) => h("option", { value: lv, selected: lv === u.level }, { iniciante: "Iniciante", intermediario: "Intermediário", avancado: "Avançado" }[lv])))),
    h("label", {}, "Meta diária (xp)", h("input", { name: "dailyGoal", type: "number", min: 10, max: 500, value: u.dailyGoal })),
    h("button", { class: "btn", type: "submit" }, "Salvar"));

  const langs = h("div", { class: "lang-manage" }, Object.entries(state.catalog.languages).map(([code, l]) => {
    const active = u.langs.includes(code);
    return h("button", { type: "button", class: `chip big ${active ? "on" : ""}`, "aria-pressed": String(active), onclick: async () => {
      try {
        const r = await post("/api/me/langs", { lang: code, remove: active || undefined });
        setUser(r.user);
        navigate("#/conta");
      } catch (e) { handleError(e); }
    } }, `${l.flag} ${l.name}`, active ? " ✓" : " +");
  }));

  const pass = h("form", { class: "stack", onsubmit: async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    try {
      await post("/api/me/password", { current: d.current, next: d.next });
      e.target.reset();
      toast("Senha alterada. Outras sessões foram encerradas.", "ok");
    } catch (err) { handleError(err); }
  } },
    h("label", {}, "Senha atual", h("input", { name: "current", type: "password", required: true, autocomplete: "current-password" })),
    h("label", {}, "Nova senha", h("input", { name: "next", type: "password", required: true, minlength: 10, autocomplete: "new-password" })),
    h("button", { class: "btn", type: "submit" }, "Trocar senha"));

  const twofaBox = h("div", { class: "stack" });
  function render2fa() {
    clear(twofaBox);
    if (state.user.twoFactor) {
      twofaBox.append(h("p", { class: "ok-mark" }, "✓ Verificação em duas etapas ativa."),
        h("form", { class: "stack", onsubmit: async (e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.target));
          try {
            const r = await post("/api/me/2fa/disable", { password: d.password, code: d.code });
            setUser(r.user);
            render2fa();
            toast("2FA desativado.", "info");
          } catch (err) { handleError(err); }
        } },
          h("label", {}, "Senha", h("input", { name: "password", type: "password", required: true, autocomplete: "current-password" })),
          h("label", {}, "Código atual", h("input", { name: "code", inputmode: "numeric", maxlength: 6, required: true, autocomplete: "one-time-code" })),
          h("button", { class: "btn ghost", type: "submit" }, "Desativar 2FA")));
      return;
    }
    twofaBox.append(h("p", { class: "muted" }, "Proteja sua conta com um app autenticador (Google Authenticator, Authy, 1Password, Microsoft Authenticator)."),
      h("button", { class: "btn", type: "button", onclick: async () => {
        try {
          const r = await post("/api/me/2fa/setup");
          clear(twofaBox).append(
            h("p", {}, "1. No app autenticador, escolha “inserir chave manualmente” e digite:"),
            h("p", { class: "secret" }, r.secret.match(/.{1,4}/g).join(" ")),
            h("p", { class: "muted small" }, "Tipo: baseado em tempo · 6 dígitos · conta: VOGA"),
            h("form", { class: "stack", onsubmit: async (e) => {
              e.preventDefault();
              try {
                const res = await post("/api/me/2fa/enable", { code: new FormData(e.target).get("code") });
                setUser(res.user);
                render2fa();
                toast("2FA ativado ✦", "ok");
              } catch (err) { handleError(err); }
            } }, h("label", {}, "2. Digite o código de 6 dígitos", h("input", { name: "code", inputmode: "numeric", maxlength: 6, required: true, autocomplete: "one-time-code" })),
              h("button", { class: "btn", type: "submit" }, "Ativar")));
        } catch (err) { handleError(err); }
      } }, "Ativar 2FA"));
  }
  render2fa();

  const sessionList = h("ul", { class: "sessions" }, sessions.map((s) => h("li", {},
    h("b", {}, s.current ? "Esta sessão" : "Outra sessão"),
    h("span", { class: "muted small" }, `${(s.ua || "").replace(/\(.*?\)/g, "").slice(0, 60)} · IP ${s.ip} · ativa ${new Date(s.lastSeen).toLocaleString("pt-BR")}`))));

  async function exportData() {
    try {
      const data = await get("/api/me/export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = h("a", { href: "#", download: "voga-meus-dados.json" });
      a.setAttribute("href", url);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) { handleError(e); }
  }

  const delForm = h("form", { class: "stack", onsubmit: async (e) => {
    e.preventDefault();
    if (!confirm("Excluir sua conta e TODOS os dados? Isso não pode ser desfeito.")) return;
    try {
      await post("/api/me/delete", { password: new FormData(e.target).get("password") });
      state.user = null;
      toast("Conta excluída.", "info");
      navigate("#/");
    } catch (err) { handleError(err); }
  } }, h("label", {}, "Confirme com sua senha", h("input", { name: "password", type: "password", required: true, autocomplete: "current-password" })),
    h("button", { class: "btn danger", type: "submit" }, "Excluir minha conta"));

  return h("div", { class: "account" },
    pageHead("Conta", u.email, null),
    h("section", { class: "panel" }, h("h2", {}, "Perfil"), profile),
    h("section", { class: "panel" }, h("h2", {}, "Voz da IA"), voicePanel()),
    h("section", { class: "panel" }, h("h2", {}, "Idiomas"), h("p", { class: "muted small" }, `Seu plano permite ${planOf().languages} idioma(s).`), langs),
    h("section", { class: "panel" }, h("h2", {}, "Segurança"), h("h3", {}, "Senha"), pass, h("h3", {}, "Verificação em duas etapas"), twofaBox),
    h("section", { class: "panel" }, h("h2", {}, "Sessões ativas"), sessionList,
      h("button", { type: "button", class: "btn ghost", onclick: async () => {
        try { await post("/api/me/sessions/revoke-others"); toast("Outras sessões encerradas.", "ok"); navigate("#/conta"); } catch (e) { handleError(e); }
      } }, "Encerrar as outras sessões")),
    h("section", { class: "panel" }, h("h2", {}, "Seus dados (LGPD)"),
      h("p", { class: "muted" }, "Baixe tudo o que guardamos sobre você ou exclua sua conta definitivamente."),
      h("button", { type: "button", class: "btn ghost", onclick: exportData }, "Baixar meus dados"),
      h("hr"), delForm));
}

void $;
