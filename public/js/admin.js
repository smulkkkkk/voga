// Painel administrativo. Toda permissão é checada no servidor; aqui é só a interface.
import { h, clear, toast, put } from "./dom.js";
import { get, post, patch, del } from "./api.js";
import { state, navigate, handleError } from "./app.js";

const fmtMoney = (c) => `R$ ${(c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;
const fmtDate = (t) => (t ? new Date(t).toLocaleString("pt-BR") : "—");

export async function adminView() {
  const stats = await get("/api/admin/stats");
  let tab = "usuarios";
  const body = h("div", { class: "admin-body" });

  const tabs = h("div", { class: "pills" }, [["usuarios", "Usuários"], ["auditoria", "Auditoria"], ["videos", "Vídeos"]].map(([id, t]) =>
    h("button", { type: "button", class: `pill ${id === tab ? "on" : ""}`, onclick: (e) => {
      tab = id;
      tabs.querySelectorAll(".pill").forEach((p) => p.classList.remove("on"));
      e.currentTarget.classList.add("on");
      load();
    } }, t)));

  async function load() {
    clear(body).append(h("p", { class: "loading" }, "carregando…"));
    try {
      const el = tab === "usuarios" ? await usersPanel() : tab === "auditoria" ? await auditPanel() : await videosPanel();
      clear(body).append(el);
    } catch (e) { handleError(e); }
  }
  load();

  const maxDay = Math.max(1, ...stats.days.map((d) => d.users));
  return h("div", { class: "admin" },
    h("header", { class: "page-head" }, h("p", { class: "kicker" }, "Admin"), h("h1", {}, "Painel."),
      !state.user.twoFactor ? h("p", { class: "notice" }, "Ative o 2FA na sua conta. Em produção, o painel exige 2FA para admins.") : null),
    h("div", { class: "tiles" },
      kpi("Usuários", stats.users), kpi("Ativos hoje", stats.activeToday), kpi("Novos (7 dias)", stats.newWeek),
      kpi("Msgs IA hoje", stats.aiToday), kpi("Receita mensal (estim.)", fmtMoney(stats.mrr)), kpi("Falhas de login 24h", stats.failedLogins24h, stats.failedLogins24h > 20)),
    h("section", { class: "panel" }, h("h2", {}, "Por plano"),
      h("div", { class: "plan-split" }, Object.entries(stats.byPlan).map(([p, n]) => h("div", {}, h("span", { class: `plan-badge p-${p}` }, state.catalog.plans[p].name), h("b", {}, String(n)))))),
    h("section", { class: "panel" }, h("h2", {}, "Usuários ativos — 14 dias"),
      stats.days.length
        ? h("div", { class: "spark" }, stats.days.map((d) => h("div", { class: "spark-col", title: `${d.day}: ${d.users} usuários, ${d.ai} msgs` },
            h("span", { class: "bar-fill", dataset: { pct: Math.round((d.users / maxDay) * 100), axis: "y" } }), h("small", {}, d.day.slice(8)))))
        : h("p", { class: "muted" }, "Sem atividade ainda.")),
    tabs, body);
}

function kpi(label, value, alert = false) {
  return h("article", { class: `tile ${alert ? "alert" : ""}` }, h("p", { class: "kicker" }, label), h("p", { class: "tile-value serif" }, String(value)));
}

async function usersPanel(qv = "", page = 0) {
  const data = await get(`/api/admin/users?q=${encodeURIComponent(qv)}&page=${page}`);
  const wrap = h("div", {});
  const search = h("input", { type: "search", placeholder: "Buscar por e-mail ou nome", value: qv, "aria-label": "Buscar usuários" });
  search.addEventListener("change", async () => wrap.replaceWith(await usersPanel(search.value, 0)));

  const rows = data.users.map((u) => {
    const planSel = h("select", { "aria-label": `Plano de ${u.email}`, onchange: (e) => act(u.id, { plan: e.target.value }) },
      Object.entries(state.catalog.plans).map(([id, p]) => h("option", { value: id, selected: id === u.plan }, p.name)));
    return h("tr", { class: u.disabled ? "off" : "" },
      h("td", {}, h("b", {}, u.name), h("br"), h("span", { class: "muted small" }, u.email)),
      h("td", {}, u.role === "admin" ? h("span", { class: "tag warn" }, "admin") : "usuário", u.twofa ? h("span", { class: "tag" }, "2FA") : null, u.locked ? h("span", { class: "tag warn" }, "bloqueado") : null),
      h("td", {}, planSel),
      h("td", {}, `${u.xp} xp · ${u.streak}🔥`),
      h("td", { class: "small" }, fmtDate(u.created_at)),
      u.id === state.user.id
        ? h("td", { class: "muted small" }, "você")
        : h("td", { class: "actions" },
            h("button", { type: "button", class: "btn small ghost", onclick: () => act(u.id, { disabled: !u.disabled }) }, u.disabled ? "Reativar" : "Suspender"),
            u.locked ? h("button", { type: "button", class: "btn small ghost", onclick: () => act(u.id, { unlock: true }) }, "Desbloquear") : null,
            h("button", { type: "button", class: "btn small ghost", onclick: async () => {
              try { await post(`/api/admin/users/${u.id}/logout`); toast("Sessões encerradas.", "ok"); } catch (e) { handleError(e); }
            } }, "Deslogar"),
            h("button", { type: "button", class: "btn small ghost", onclick: (e) => {
              // Mudar permissão exige confirmar a SUA senha (campo mascarado, não prompt()).
              const pw = h("input", { type: "password", placeholder: "sua senha", autocomplete: "current-password", "aria-label": "Sua senha" });
              const form = h("form", { class: "inline-form", onsubmit: (ev) => {
                ev.preventDefault();
                if (pw.value) act(u.id, { role: u.role === "admin" ? "user" : "admin", password: pw.value });
              } }, pw, h("button", { class: "btn small", type: "submit" }, "Confirmar"));
              e.currentTarget.replaceWith(form);
              pw.focus();
            } }, u.role === "admin" ? "Remover admin" : "Tornar admin")));
  });

  async function act(id, body) {
    try {
      await patch(`/api/admin/users/${id}`, body);
      toast("Atualizado.", "ok");
      wrap.replaceWith(await usersPanel(search.value, page));
    } catch (e) { handleError(e); }
  }

  const pages = Math.ceil(data.total / 25);
  put(wrap,
    h("div", { class: "toolbar" }, search, h("span", { class: "muted small" }, `${data.total} usuário(s)`)),
    h("div", { class: "table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Usuário", "Papel", "Plano", "Progresso", "Desde", "Ações"].map((t) => h("th", {}, t)))),
      h("tbody", {}, rows))),
    pages > 1 ? h("div", { class: "row" },
      h("button", { type: "button", class: "btn small ghost", disabled: page === 0, onclick: async () => wrap.replaceWith(await usersPanel(qv, page - 1)) }, "← anterior"),
      h("span", { class: "muted small" }, `${page + 1}/${pages}`),
      h("button", { type: "button", class: "btn small ghost", disabled: page + 1 >= pages, onclick: async () => wrap.replaceWith(await usersPanel(qv, page + 1)) }, "próxima →")) : null);
  return wrap;
}

const ACTIONS = {
  signup: "cadastro", login: "login", logout: "logout", login_fail: "senha errada", login_lockout: "conta bloqueada", login_locked: "tentativa em conta bloqueada",
  login_disabled: "login de conta suspensa", "2fa_fail": "código 2FA errado", "2fa_enable": "2FA ativado", "2fa_disable": "2FA desativado",
  password_change: "troca de senha", sessions_revoked: "sessões encerradas", account_deleted: "conta excluída", plan_change: "troca de plano",
  stepup_fail: "confirmação de senha falhou", admin_update_user: "admin alterou usuário", admin_force_logout: "admin deslogou usuário",
  admin_video_add: "vídeo adicionado", admin_video_delete: "vídeo removido", admin_created_cli: "admin criado via terminal",
};

async function auditPanel(page = 0) {
  const data = await get(`/api/admin/audit?page=${page}`);
  const wrap = h("div", {},
    h("div", { class: "table-wrap" }, h("table", {},
      h("thead", {}, h("tr", {}, ["Quando", "Evento", "Usuário", "Por", "IP", "Detalhe"].map((t) => h("th", {}, t)))),
      h("tbody", {}, data.rows.map((r) => h("tr", { class: /fail|lock|disabled/.test(r.action) ? "warnrow" : "" },
        h("td", { class: "small" }, fmtDate(r.at)), h("td", {}, ACTIONS[r.action] || r.action), h("td", { class: "small" }, r.user || "—"),
        h("td", { class: "small" }, r.actor || "—"), h("td", { class: "small" }, r.ip || "—"), h("td", { class: "small mono" }, r.detail || "")))))),
    h("div", { class: "row" },
      h("button", { type: "button", class: "btn small ghost", disabled: page === 0, onclick: async () => wrap.replaceWith(await auditPanel(page - 1)) }, "← mais recentes"),
      h("button", { type: "button", class: "btn small ghost", disabled: data.rows.length < 50, onclick: async () => wrap.replaceWith(await auditPanel(page + 1)) }, "mais antigos →")));
  return wrap;
}

async function videosPanel() {
  const { videos } = await get("/api/admin/videos");
  const kinds = ["fala de rua", "gírias", "pronúncia", "listening", "sotaques", "série", "cultura", "fala real"];
  const form = h("form", { class: "inline-form wrap", onsubmit: async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    try {
      await post("/api/admin/videos", d);
      state.content = {};
      toast("Vídeo adicionado.", "ok");
      navigate("#/admin");
    } catch (err) { handleError(err); }
  } },
    h("select", { name: "lang", "aria-label": "Idioma" }, Object.entries(state.catalog.languages).map(([k, l]) => h("option", { value: k }, l.name))),
    h("input", { name: "title", placeholder: "Título", required: true, minlength: 3, maxlength: 120 }),
    h("input", { name: "url", type: "url", placeholder: "https://www.youtube.com/watch?v=…", required: true, maxlength: 300 }),
    h("select", { name: "kind", "aria-label": "Tipo" }, kinds.map((k) => h("option", { value: k }, k))),
    h("select", { name: "level", "aria-label": "Nível" }, state.catalog.levels.map((l) => h("option", { value: l }, l))),
    h("button", { class: "btn", type: "submit" }, "Adicionar"));
  return h("div", {},
    h("section", { class: "panel" }, h("h2", {}, "Novo vídeo"), h("p", { class: "muted small" }, "Só links do YouTube. Os vídeos aparecem no topo da aba Vídeos do idioma."), form),
    h("ul", { class: "custom-list" }, videos.map((v) => h("li", {},
      h("b", {}, v.title), h("span", { class: "muted small" }, `${state.catalog.languages[v.lang].name} · ${v.kind} · ${v.level} · ${v.youtube_id}`),
      h("button", { type: "button", class: "btn small ghost", onclick: async (e) => {
        if (!confirm(`Remover “${v.title}”?`)) return;
        try { await del(`/api/admin/videos/${v.id}`); e.target.closest("li").remove(); state.content = {}; } catch (err) { handleError(err); }
      } }, "Remover")))));
}
