// VOGA — shell do app: estado, rotas, landing, login/cadastro e layout.
import { h, $, clear, toast, icon } from "./dom.js";
import { get, post, patch, setCsrf, ApiError } from "./api.js";
import { drawMascot } from "./mascots.js";
import * as V from "./views.js";
import { adminView } from "./admin.js";

export const state = { catalog: null, user: null, content: {} };
const app = $("#app");

export const mascotOf = (id = state.user?.mascot) => state.catalog.mascots.find((m) => m.id === id) || state.catalog.mascots[0];
export const langInfo = (code = state.user?.lang) => state.catalog.languages[code];
export const planOf = (id = state.user?.plan) => state.catalog.plans[id];

export async function loadContent(lang = state.user.lang) {
  if (!state.content[lang]) state.content[lang] = await get(`/api/content/${lang}`);
  return state.content[lang];
}

export function setUser(user) {
  state.user = user;
  renderTopbar();
}

export async function refreshUser() {
  const { user } = await get("/api/me");
  setUser(user);
  return user;
}

export function navigate(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

export function handleError(err) {
  if (err instanceof ApiError) {
    toast(err.message, "error");
    if (err.code === "plan_limit") setTimeout(() => toast("Veja os planos em Planos ✦", "info"), 1600);
    if (err.code === "csrf") setTimeout(() => location.reload(), 1500);
  } else {
    console.error(err);
    toast("Algo deu errado.", "error");
  }
}

// ---------- Rotas ----------
const NAV = [
  ["hoje", "Hoje", "home", V.homeView],
  ["conversa", "Conversa", "chat", V.chatView],
  ["memorizar", "Memorizar", "cards", V.srsView],
  ["girias", "Gírias", "slang", V.slangView],
  ["ouvir", "Listening", "ear", V.listeningView],
  ["pronuncia", "Pronúncia", "mic", V.pronunciationView],
  ["videos", "Vídeos", "video", V.videosView],
  ["mascotes", "Mascotes", "face", V.mascotsView],
  ["planos", "Planos", "star", V.plansView],
  ["conta", "Conta", "user", V.accountView],
];

async function render() {
  const route = (location.hash.replace(/^#\/?/, "") || "").split("?")[0];
  window.speechSynthesis?.cancel();
  if (!state.user) {
    if (route === "entrar") return mount(authView("login"));
    if (route === "criar") return mount(authView("signup"));
    return mount(landingView());
  }
  if (["", "entrar", "criar"].includes(route)) return navigate("#/hoje");
  const entry = NAV.find(([r]) => r === route);
  const view = route === "admin" && state.user.role === "admin" ? adminView : entry?.[3];
  if (!view) return navigate("#/hoje");
  mountShell(route);
  const main = $("#main");
  clear(main).append(h("div", { class: "loading" }, "carregando…"));
  try {
    const el = await view();
    clear(main).append(el);
    main.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  } catch (err) {
    clear(main).append(h("div", { class: "empty" }, err.message || "Erro ao carregar."));
    handleError(err);
  }
}

function mount(el) {
  clear(app).append(el);
  window.scrollTo({ top: 0, behavior: "instant" });
}

// ---------- Layout logado ----------
function mountShell(route) {
  if (!$("#shell")) {
    clear(app).append(
      h("div", { id: "shell", class: "shell" },
        h("aside", { class: "side" },
          h("a", { class: "brand", href: "#/hoje", "aria-label": "VOGA, início" }, "VOGA"),
          h("nav", { class: "nav", "aria-label": "Seções" },
            NAV.map(([r, label, ic]) => h("a", { href: `#/${r}`, class: "nav-item", dataset: { r } }, icon(ic), h("span", {}, label))),
            h("a", { href: "#/admin", class: "nav-item admin-link", dataset: { r: "admin" }, hidden: state.user.role !== "admin" }, icon("shield"), h("span", {}, "Admin"))),
          h("button", { class: "nav-item logout", type: "button", onclick: logout }, icon("out"), h("span", {}, "Sair"))),
        h("div", { class: "stage" },
          h("header", { class: "topbar", id: "topbar" }),
          h("main", { id: "main", class: "main", tabindex: "-1" }))),
    );
  }
  for (const a of document.querySelectorAll(".nav-item[data-r]")) a.classList.toggle("active", a.dataset.r === route);
  if (state.user.role === "admin") $(".admin-link").hidden = false;
  renderTopbar();
}

function renderTopbar() {
  const bar = $("#topbar");
  if (!bar || !state.user) return;
  const u = state.user;
  const m = mascotOf();
  clear(bar).append(
    h("div", { class: "langs", role: "group", "aria-label": "Idioma em estudo" },
      u.langs.map((code) => h("button", {
        type: "button", class: `chip ${code === u.lang ? "on" : ""}`, title: langInfo(code).name, "aria-pressed": String(code === u.lang),
        onclick: async () => {
          if (code === u.lang) return;
          try {
            const r = await patch("/api/me", { lang: code });
            setUser(r.user);
            render();
          } catch (e) { handleError(e); }
        },
      }, langInfo(code).flag)),
      h("a", { class: "chip add", href: "#/conta", title: "Adicionar idioma" }, "+")),
    h("div", { class: "stats" },
      h("span", { class: "stat", title: "Sequência de dias" }, icon("fire"), String(u.streak)),
      h("span", { class: "stat", title: "XP total" }, h("b", {}, String(u.xp)), " xp"),
      h("span", { class: `plan-badge p-${u.plan}` }, planOf().name),
      h("a", { class: "mini-mascot", href: "#/mascotes", title: `Mascote: ${m.name}` }, drawMascot(m.look, { size: 40, label: m.name }))),
  );
}

async function logout() {
  try { await post("/api/auth/logout"); } catch {}
  state.user = null;
  state.content = {};
  setCsrf(null);
  navigate("#/");
}
window.addEventListener("voga:logout", () => {
  if (state.user) {
    state.user = null;
    toast("Sua sessão expirou. Entre novamente.");
    navigate("#/entrar");
  }
});

// ---------- Landing ----------
function landingView() {
  const c = state.catalog;
  const ticker = ["no cap", "¿qué onda?", "c'est ouf", "boh", "läuft bei dir", "it's giving", "vale", "kiffer", "magari", "Alter!", "I'm down", "chido", "ça marche", "dai!", "kein Ding"];
  return h("div", { class: "landing" },
    h("header", { class: "l-top" },
      h("span", { class: "brand" }, "VOGA"),
      h("nav", {}, h("a", { href: "#/", onclick: (e) => { e.preventDefault(); $("#planos-l").scrollIntoView({ behavior: "smooth" }); } }, "Planos"), h("a", { href: "#/entrar", class: "btn ghost" }, "Entrar"), h("a", { href: "#/criar", class: "btn" }, "Começar grátis"))),
    h("section", { class: "hero" },
      h("div", { class: "hero-text" },
        h("p", { class: "kicker" }, "Inglês · Español · Français · Italiano · Deutsch"),
        h("h1", {}, "Fale como ", h("em", {}, "gente"), " de verdade."),
        h("p", { class: "lede" }, "Esqueça a gramática de livro. Converse com um mascote IA que corrige sua fala, aprenda as gírias que ninguém ensina e treine o ouvido com o jeito real que os nativos falam."),
        h("div", { class: "cta" }, h("a", { href: "#/criar", class: "btn big" }, "Criar conta grátis"), h("a", { href: "#/entrar", class: "btn ghost big" }, "Já tenho conta"))),
      h("div", { class: "hero-cast", "aria-label": "Alguns mascotes" },
        c.mascots.slice(0, 9).map((m, i) => h("figure", { class: `cast c${i}` }, drawMascot(m.look, { size: 120, label: m.name }), h("figcaption", {}, m.name))))),
    h("div", { class: "ticker", "aria-hidden": "true" }, h("div", { class: "ticker-track" }, [...ticker, ...ticker].map((t) => h("span", {}, t, h("i", {}, "✦"))))),
    h("section", { class: "features" },
      [
        ["01", "Conversa com IA", "Seu mascote conversa no idioma, corrige cada frase e explica em português."],
        ["02", "Gírias & fala real", "No cap, ¿qué onda?, c'est ouf: o que a galera fala nas ruas, por região."],
        ["03", "Memorização", "Repetição espaçada: o app traz cada frase de volta na hora certa de você esquecer."],
        ["04", "Listening & pronúncia", "Ditado com velocidade ajustável e treino de pronúncia com nota por palavra."],
        ["05", "Vídeos recomendados", "Entrevistas de rua, séries e canais escolhidos por nível e tema."],
        ["06", "Seguro de verdade", "Senhas com scrypt, 2FA, sessões protegidas, seus dados exportáveis e apagáveis."],
      ].map(([n, t, d]) => h("article", { class: "feature" }, h("span", { class: "num" }, n), h("h3", {}, t), h("p", {}, d)))),
    h("section", { class: "cast-all" },
      h("h2", {}, "Escolha quem te ensina."),
      h("p", { class: "lede" }, "Mulheres, homens, crianças, pessoas negras, indígena, asiática, muçulmana, não-binária, cadeirante, surda — e bichos. Todos liberados em todos os planos."),
      h("div", { class: "cast-grid" }, c.mascots.map((m) => h("figure", { class: "cast-card" }, drawMascot(m.look, { size: 96, label: m.name }), h("figcaption", {}, h("b", {}, m.name), h("span", {}, m.who)))))),
    h("section", { class: "plans-l", id: "planos-l" }, h("h2", {}, "Planos"), V.planCards(null)),
    h("footer", { class: "foot" }, h("span", { class: "brand" }, "VOGA"), h("span", {}, "Idiomas como se fala. © ", String(new Date().getFullYear()))),
  );
}

// ---------- Login / cadastro ----------
function authView(mode) {
  const isSignup = mode === "signup";
  const err = h("p", { class: "form-error", role: "alert" });
  let ticket = null;

  const fields = isSignup
    ? [
        h("label", {}, "Seu nome", h("input", { name: "name", required: true, minlength: 2, maxlength: 60, autocomplete: "name" })),
        h("label", {}, "E-mail", h("input", { name: "email", type: "email", required: true, maxlength: 254, autocomplete: "email" })),
        h("label", {}, "Senha", h("input", { name: "password", type: "password", required: true, minlength: 10, maxlength: 128, autocomplete: "new-password" }),
          h("small", {}, "10+ caracteres, misturando 3 tipos: minúsculas, MAIÚSCULAS, números ou símbolos.")),
        h("label", {}, "Quero aprender", h("select", { name: "lang" }, Object.entries(state.catalog.languages).map(([k, l]) => h("option", { value: k }, `${l.name} — ${l.native}`)))),
      ]
    : [
        h("label", {}, "E-mail", h("input", { name: "email", type: "email", required: true, maxlength: 254, autocomplete: "username" })),
        h("label", {}, "Senha", h("input", { name: "password", type: "password", required: true, maxlength: 128, autocomplete: "current-password" })),
      ];

  const codeField = h("label", { class: "twofa", hidden: true }, "Código do app autenticador",
    h("input", { name: "code", inputmode: "numeric", pattern: "\\d{6}", maxlength: 6, autocomplete: "one-time-code" }));

  const submit = h("button", { class: "btn big wide", type: "submit" }, isSignup ? "Criar conta" : "Entrar");
  const form = h("form", {
    class: "auth-form", novalidate: false,
    onsubmit: async (e) => {
      e.preventDefault();
      err.textContent = "";
      submit.disabled = true;
      const data = Object.fromEntries(new FormData(form));
      try {
        let r;
        if (ticket) r = await post("/api/auth/2fa", { ticket, code: data.code });
        else if (isSignup) r = await post("/api/auth/signup", { name: data.name, email: data.email, password: data.password, lang: data.lang });
        else r = await post("/api/auth/login", { email: data.email, password: data.password });
        if (r.need2fa) {
          ticket = r.ticket;
          codeField.hidden = false;
          codeField.querySelector("input").focus();
          submit.textContent = "Verificar";
          return;
        }
        state.user = r.user;
        navigate(isSignup ? "#/mascotes" : "#/hoje");
        if (isSignup) toast("Conta criada! Escolha seu mascote ✦", "ok");
      } catch (e2) {
        err.textContent = e2.message;
      } finally {
        submit.disabled = false;
      }
    },
  }, fields, codeField, err, submit);

  const m = state.catalog.mascots[isSignup ? 2 : 0];
  return h("div", { class: "auth" },
    h("a", { class: "brand back", href: "#/" }, "VOGA"),
    h("div", { class: "auth-card" },
      h("div", { class: "auth-mascot" }, drawMascot(m.look, { size: 130, label: m.name })),
      h("h1", {}, isSignup ? "Bora começar." : "Bem-vindo de volta."),
      form,
      h("p", { class: "switch" }, isSignup ? "Já tem conta? " : "Não tem conta? ", h("a", { href: isSignup ? "#/entrar" : "#/criar" }, isSignup ? "Entrar" : "Criar grátis"))));
}

// ---------- Boot ----------
async function boot() {
  try {
    state.catalog = await get("/api/catalog");
  } catch {
    clear(app).append(h("div", { class: "boot" }, "Servidor offline."));
    return;
  }
  try {
    const r = await get("/api/me");
    state.user = r.user;
  } catch {
    state.user = null;
  }
  window.addEventListener("hashchange", render);
  render();
}
boot();
