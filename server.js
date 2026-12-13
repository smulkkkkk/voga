// VOGA — servidor HTTP sem framework e sem dependências de runtime (exceto o SDK opcional da IA).
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import crypto from "node:crypto";
import { openDb } from "./lib/db.js";
import {
  hashPassword, verifyPassword, passwordProblem, randomToken, sha256, safeEqual, setMasterKey, encrypt, decrypt,
  newTotpSecret, verifyTotp, RateLimiter, validate, ValidationError, EMAIL_RE,
} from "./lib/security.js";
import { LANGUAGES, LANG_CODES, LEVELS, PLANS, PLAN_IDS, MASCOTS, MASCOT_IDS, MODES, SCENARIOS } from "./lib/catalog.js";
import { CONTENT } from "./lib/content.js";
import { tutorReply, aiAvailable } from "./lib/ai.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
if (fs.existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));

const PORT = Number(process.env.PORT) || 5173;
const PROD = process.env.NODE_ENV === "production";
const TRUST_PROXY = process.env.TRUST_PROXY === "1";
const PUBLIC_ORIGIN = (process.env.PUBLIC_ORIGIN || `http://localhost:${PORT}`).replace(/\/$/, "");
const PAYMENTS_MODE = process.env.PAYMENTS_MODE || (PROD ? "off" : "demo");
const DATA_DIR = process.env.VOGA_DATA_DIR || path.join(ROOT, "data");
const PUBLIC_DIR = path.join(ROOT, "public");
const COOKIE = PROD ? "__Host-voga_sid" : "voga_sid";
const IDLE_MS = 2 * 60 * 60 * 1000; // sessão expira após 2h parada
const ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000; // e no máximo 7 dias
const LOCK_AFTER = 5;
const MAX_BODY = 32 * 1024;

// ---------- Chave mestra (criptografa segredos de 2FA em repouso) ----------
fs.mkdirSync(DATA_DIR, { recursive: true });
const secretFile = path.join(DATA_DIR, ".secret");
if (!process.env.VOGA_SECRET && !fs.existsSync(secretFile)) {
  fs.writeFileSync(secretFile, crypto.randomBytes(48).toString("base64"), { mode: 0o600 });
}
setMasterKey(process.env.VOGA_SECRET || fs.readFileSync(secretFile, "utf8"));

const db = openDb(path.join(DATA_DIR, "voga.db"));
const q = (sql) => db.prepare(sql);

// ---------- Limitadores ----------
const limits = {
  global: new RateLimiter(300, 60_000), // 300 req/min por IP
  auth: new RateLimiter(20, 15 * 60_000), // 20 tentativas de login/2FA por IP a cada 15 min
  signup: new RateLimiter(Number(process.env.SIGNUP_LIMIT_PER_HOUR) || 5, 60 * 60_000), // contas por IP por hora
  chat: new RateLimiter(20, 60_000), // 20 mensagens/min por usuário (além do limite diário do plano)
  sensitive: new RateLimiter(10, 15 * 60_000), // troca de senha, 2FA, exclusão
};

// ---------- Utilidades ----------
const now = () => Date.now();
const today = () => new Date().toLocaleDateString("sv-SE");
const yesterday = () => new Date(Date.now() - 864e5).toLocaleDateString("sv-SE");

function clientIp(req) {
  if (TRUST_PROXY) {
    const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    if (fwd) return fwd;
  }
  return req.socket.remoteAddress || "?";
}

function audit(action, { userId = null, actorId = null, detail = null, ip = null } = {}) {
  q("INSERT INTO audit (at, user_id, actor_id, action, detail, ip) VALUES (?,?,?,?,?,?)").run(
    now(), userId, actorId, action, detail ? JSON.stringify(detail).slice(0, 1000) : null, ip,
  );
}

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: https://i.ytimg.com",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "font-src 'self'",
  "frame-src https://www.youtube-nocookie.com",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(PROD ? ["upgrade-insecure-requests"] : []),
].join("; ");

function securityHeaders(res) {
  res.setHeader("Content-Security-Policy", CSP);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "microphone=(self), camera=(), geolocation=(), payment=(), usb=(), interest-cohort=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("X-DNS-Prefetch-Control", "off");
  if (PROD) res.setHeader("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
}

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(JSON.stringify(body));
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function sessionCookie(value, maxAgeSec) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${PROD ? "; Secure" : ""}`;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const type = String(req.headers["content-type"] || "");
    if (!type.startsWith("application/json")) return reject(new HttpError(415, "Envie JSON."));
    const tooBig = () => new HttpError(413, "Requisição grande demais.", { close: true });
    if (Number(req.headers["content-length"]) > MAX_BODY) return reject(tooBig());
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        req.removeAllListeners("data");
        req.resume(); // descarta o resto sem guardar na memória
        reject(tooBig());
      } else chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        reject(new HttpError(400, "JSON inválido."));
      }
    });
    req.on("error", reject);
  });
}

// ---------- Sessões ----------
function createSession(res, user, req) {
  const token = randomToken(32);
  const csrf = randomToken(24);
  q("INSERT INTO sessions (id_hash, user_id, csrf, created_at, last_seen, ip, ua) VALUES (?,?,?,?,?,?,?)").run(
    sha256(token), user.id, csrf, now(), now(), clientIp(req), String(req.headers["user-agent"] || "").slice(0, 200),
  );
  res.setHeader("Set-Cookie", sessionCookie(token, ABSOLUTE_MS / 1000));
  return csrf;
}

function loadSession(req) {
  const token = parseCookies(req)[COOKIE];
  if (!token || token.length > 100) return null;
  const idHash = sha256(token);
  const row = q("SELECT * FROM sessions WHERE id_hash = ?").get(idHash);
  if (!row) return null;
  const t = now();
  if (t - row.last_seen > IDLE_MS || t - row.created_at > ABSOLUTE_MS) {
    q("DELETE FROM sessions WHERE id_hash = ?").run(idHash);
    return null;
  }
  const user = q("SELECT * FROM users WHERE id = ?").get(row.user_id);
  if (!user || user.disabled) return null;
  if (t - row.last_seen > 60_000) q("UPDATE sessions SET last_seen = ? WHERE id_hash = ?").run(t, idHash);
  if (user.plan !== "free" && user.plan_until && user.plan_until < t) {
    q("UPDATE users SET plan = 'free', plan_until = NULL WHERE id = ?").run(user.id);
    user.plan = "free";
  }
  return { session: row, user };
}

setInterval(() => {
  const t = now();
  q("DELETE FROM sessions WHERE last_seen < ? OR created_at < ?").run(t - IDLE_MS, t - ABSOLUTE_MS);
  q("DELETE FROM pending_2fa WHERE expires < ?").run(t);
  q("DELETE FROM audit WHERE at < ?").run(t - 365 * 864e5); // retenção de 1 ano
}, 10 * 60_000).unref();

// ---------- Visões públicas de dados ----------
function langsOf(user) {
  try {
    const list = JSON.parse(user.langs);
    return Array.isArray(list) ? list.filter((l) => LANG_CODES.includes(l)) : [user.lang];
  } catch {
    return [user.lang];
  }
}

function usageToday(userId) {
  return q("SELECT ai, xp FROM usage WHERE user_id = ? AND day = ?").get(userId, today()) || { ai: 0, xp: 0 };
}

function publicUser(u) {
  const plan = PLANS[u.plan] || PLANS.free;
  const use = usageToday(u.id);
  return {
    id: u.id, name: u.name, email: u.email, role: u.role, plan: u.plan, planUntil: u.plan_until,
    lang: u.lang, langs: langsOf(u), level: u.level, mascot: u.mascot, xp: u.xp,
    streak: u.last_active === today() || u.last_active === yesterday() ? u.streak : 0,
    dailyGoal: u.daily_goal, twoFactor: Boolean(u.totp_secret),
    today: { ai: use.ai, xp: use.xp, aiLimit: plan.aiPerDay },
  };
}

function addXp(user, amount) {
  const day = today();
  let streak = user.streak;
  if (user.last_active !== day) streak = user.last_active === yesterday() ? streak + 1 : 1;
  q("UPDATE users SET xp = xp + ?, streak = ?, last_active = ? WHERE id = ?").run(amount, streak, day, user.id);
  q("INSERT INTO usage (user_id, day, xp) VALUES (?,?,?) ON CONFLICT(user_id, day) DO UPDATE SET xp = xp + excluded.xp").run(user.id, day, amount);
}

function requireLang(user, lang) {
  if (!LANG_CODES.includes(lang)) throw new HttpError(400, "Idioma inválido.");
  if (!langsOf(user).includes(lang)) throw new HttpError(403, "Ative esse idioma primeiro (veja seu plano).", { code: "lang_locked" });
}

// ---------- Memorização (SM-2 simplificado) ----------
const NEW_PER_DAY = 10;
function seedCards(user, lang) {
  const startOfDay = new Date(new Date().toDateString()).getTime();
  const introduced = q("SELECT COUNT(*) AS n FROM cards WHERE user_id = ? AND lang = ? AND custom = 0 AND created_at >= ?").get(user.id, lang, startOfDay).n;
  let room = NEW_PER_DAY - introduced;
  if (room <= 0) return;
  const existing = new Set(q("SELECT card_key FROM cards WHERE user_id = ? AND lang = ?").all(user.id, lang).map((r) => r.card_key));
  const pool = [
    ...CONTENT[lang].cards.map((c, i) => ({ key: `c${i}`, front: c.front, back: c.back })),
    ...CONTENT[lang].slang.map((s, i) => ({ key: `s${i}`, front: s.term, back: `${s.meaning} — “${s.example}”` })),
  ];
  const insert = q("INSERT OR IGNORE INTO cards (user_id, lang, card_key, front, back, due, created_at) VALUES (?,?,?,?,?,?,?)");
  for (const card of pool) {
    if (room <= 0) break;
    if (existing.has(card.key)) continue;
    insert.run(user.id, lang, card.key, card.front, card.back, now(), now());
    room--;
  }
}

function schedule(card, grade) {
  // grade: 0 errei, 1 difícil, 2 bom, 3 fácil
  let { ease, interval, reps, lapses } = card;
  if (grade === 0) {
    reps = 0;
    lapses++;
    interval = 0;
    ease = Math.max(1.3, ease - 0.2);
    return { ease, interval, reps, lapses, due: now() + 60_000 };
  }
  const q5 = [0, 3, 4, 5][grade];
  ease = Math.max(1.3, ease + (0.1 - (5 - q5) * (0.08 + (5 - q5) * 0.02)));
  reps++;
  if (reps === 1) interval = grade === 3 ? 3 : 1;
  else if (reps === 2) interval = grade === 1 ? 3 : 6;
  else interval = Math.round(interval * ease * (grade === 1 ? 0.8 : grade === 3 ? 1.3 : 1));
  return { ease, interval, reps, lapses, due: now() + interval * 864e5 };
}

// ---------- 2FA pendente em memória (configuração) ----------
const pendingTotp = new Map(); // userId -> { secret, exp }

// ---------- Rotas ----------
const routes = [];
const route = (method, pattern, opts, handler) => {
  const keys = [];
  const re = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
  routes.push({ method, re, keys, handler, ...opts });
};
const PUBLIC = { auth: false };
const USER = { auth: true };
const ADMIN = { auth: true, admin: true };

route("GET", "/api/catalog", PUBLIC, async () => ({
  languages: LANGUAGES, plans: PLANS, mascots: MASCOTS, modes: MODES, scenarios: SCENARIOS, levels: LEVELS,
  payments: PAYMENTS_MODE, ai: await aiAvailable(),
}));

route("POST", "/api/auth/signup", PUBLIC, async ({ req, res, body, ip }) => {
  const wait = limits.signup.take(ip);
  if (wait) throw new HttpError(429, "Muitas contas criadas. Tente mais tarde.", { retryAfter: wait });
  const data = validate(body, {
    name: { type: "string", min: 2, max: 60, label: "Nome" },
    email: { type: "string", max: 254, pattern: EMAIL_RE, label: "E-mail" },
    password: { type: "string", max: 128, trim: false, label: "Senha" },
    lang: { type: "string", enum: LANG_CODES, optional: true },
    mascot: { type: "string", enum: MASCOT_IDS, optional: true },
  });
  const problem = passwordProblem(data.password, data.email);
  if (problem) throw new HttpError(400, problem);
  const email = data.email.toLowerCase();
  const pass = hashPassword(data.password);
  if (q("SELECT 1 FROM users WHERE email = ?").get(email)) {
    throw new HttpError(409, "Não foi possível criar a conta com esse e-mail. Já tem conta? Entre.");
  }
  const lang = data.lang || "en";
  const info = q(
    "INSERT INTO users (email, name, pass_hash, lang, langs, mascot, created_at, pass_changed_at) VALUES (?,?,?,?,?,?,?,?)",
  ).run(email, data.name, pass, lang, JSON.stringify([lang]), data.mascot || "zuri", now(), now());
  const user = q("SELECT * FROM users WHERE id = ?").get(info.lastInsertRowid);
  audit("signup", { userId: user.id, ip });
  const csrf = createSession(res, user, req);
  return { user: publicUser(user), csrf };
});

route("POST", "/api/auth/login", PUBLIC, async ({ req, res, body, ip }) => {
  const wait = limits.auth.take(ip);
  if (wait) throw new HttpError(429, "Muitas tentativas. Aguarde alguns minutos.", { retryAfter: wait });
  const data = validate(body, {
    email: { type: "string", max: 254, label: "E-mail" },
    password: { type: "string", max: 128, trim: false, label: "Senha" },
  });
  const user = q("SELECT * FROM users WHERE email = ?").get(data.email.toLowerCase());
  const ok = verifyPassword(data.password, user?.pass_hash);
  const fail = () => new HttpError(401, "E-mail ou senha incorretos.");
  if (!user) throw fail();
  if (user.locked_until > now()) {
    audit("login_locked", { userId: user.id, ip });
    throw new HttpError(423, "Conta temporariamente bloqueada por segurança. Tente em alguns minutos.");
  }
  if (!ok) {
    const fails = user.failed_logins + 1;
    const lock = fails >= LOCK_AFTER ? now() + Math.min(60, 15 * 2 ** (fails - LOCK_AFTER)) * 60_000 : 0;
    q("UPDATE users SET failed_logins = ?, locked_until = ? WHERE id = ?").run(fails, lock, user.id);
    audit(lock ? "login_lockout" : "login_fail", { userId: user.id, ip });
    throw fail();
  }
  if (user.disabled) {
    audit("login_disabled", { userId: user.id, ip });
    throw fail();
  }
  q("UPDATE users SET failed_logins = 0, locked_until = 0 WHERE id = ?").run(user.id);
  if (user.totp_secret) {
    const ticket = randomToken(24);
    q("INSERT INTO pending_2fa (token_hash, user_id, expires) VALUES (?,?,?)").run(sha256(ticket), user.id, now() + 5 * 60_000);
    return { need2fa: true, ticket };
  }
  audit("login", { userId: user.id, ip });
  const csrf = createSession(res, user, req);
  return { user: publicUser(user), csrf };
});

route("POST", "/api/auth/2fa", PUBLIC, async ({ req, res, body, ip }) => {
  const wait = limits.auth.take(ip);
  if (wait) throw new HttpError(429, "Muitas tentativas. Aguarde.", { retryAfter: wait });
  const data = validate(body, {
    ticket: { type: "string", max: 64 },
    code: { type: "string", pattern: /^\d{6}$/, label: "Código" },
  });
  const pending = q("SELECT * FROM pending_2fa WHERE token_hash = ?").get(sha256(data.ticket));
  if (!pending || pending.expires < now() || pending.attempts >= 5) throw new HttpError(401, "Sessão de verificação expirou. Entre de novo.");
  const user = q("SELECT * FROM users WHERE id = ?").get(pending.user_id);
  const counter = verifyTotp(decrypt(user.totp_secret), data.code, user.totp_last);
  if (counter === null) {
    q("UPDATE pending_2fa SET attempts = attempts + 1 WHERE token_hash = ?").run(sha256(data.ticket));
    audit("2fa_fail", { userId: user.id, ip });
    throw new HttpError(401, "Código inválido.");
  }
  q("DELETE FROM pending_2fa WHERE token_hash = ?").run(sha256(data.ticket));
  q("UPDATE users SET totp_last = ? WHERE id = ?").run(counter, user.id);
  audit("login", { userId: user.id, ip, detail: { twoFactor: true } });
  const csrf = createSession(res, user, req);
  return { user: publicUser(user), csrf };
});

route("POST", "/api/auth/logout", USER, async ({ res, session, user, ip }) => {
  q("DELETE FROM sessions WHERE id_hash = ?").run(session.id_hash);
  audit("logout", { userId: user.id, ip });
  res.setHeader("Set-Cookie", sessionCookie("", 0));
  return { ok: true };
});

route("GET", "/api/me", USER, async ({ user, session }) => ({ user: publicUser(user), csrf: session.csrf }));

route("PATCH", "/api/me", USER, async ({ user, body }) => {
  const data = validate(body, {
    name: { type: "string", min: 2, max: 60, optional: true },
    lang: { type: "string", enum: LANG_CODES, optional: true },
    level: { type: "string", enum: LEVELS, optional: true },
    mascot: { type: "string", enum: MASCOT_IDS, optional: true },
    dailyGoal: { type: "int", min: 10, max: 500, optional: true },
  });
  if (data.lang) requireLang(user, data.lang);
  q(`UPDATE users SET name = COALESCE(?, name), lang = COALESCE(?, lang), level = COALESCE(?, level),
     mascot = COALESCE(?, mascot), daily_goal = COALESCE(?, daily_goal) WHERE id = ?`).run(
    data.name ?? null, data.lang ?? null, data.level ?? null, data.mascot ?? null, data.dailyGoal ?? null, user.id,
  );
  return { user: publicUser(q("SELECT * FROM users WHERE id = ?").get(user.id)) };
});

route("POST", "/api/me/langs", USER, async ({ user, body }) => {
  const { lang, remove } = validate(body, { lang: { type: "string", enum: LANG_CODES }, remove: { type: "bool", optional: true } });
  let list = langsOf(user);
  if (remove) {
    if (list.length === 1) throw new HttpError(400, "Você precisa de pelo menos um idioma.");
    list = list.filter((l) => l !== lang);
  } else if (!list.includes(lang)) {
    const max = (PLANS[user.plan] || PLANS.free).languages;
    if (list.length >= max) throw new HttpError(403, `Seu plano permite ${max} idioma(s). Troque um ou faça upgrade.`, { code: "plan_limit" });
    list.push(lang);
  }
  const active = list.includes(user.lang) ? user.lang : list[0];
  q("UPDATE users SET langs = ?, lang = ? WHERE id = ?").run(JSON.stringify(list), remove ? active : lang, user.id);
  return { user: publicUser(q("SELECT * FROM users WHERE id = ?").get(user.id)) };
});

function stepUp(user, password, ip) {
  const wait = limits.sensitive.take(`u${user.id}`);
  if (wait) throw new HttpError(429, "Muitas tentativas. Aguarde.", { retryAfter: wait });
  if (!verifyPassword(password, user.pass_hash)) {
    audit("stepup_fail", { userId: user.id, ip });
    throw new HttpError(403, "Senha atual incorreta.");
  }
}

route("POST", "/api/me/password", USER, async ({ req, res, user, session, body, ip }) => {
  const data = validate(body, {
    current: { type: "string", max: 128, trim: false },
    next: { type: "string", max: 128, trim: false },
  });
  stepUp(user, data.current, ip);
  const problem = passwordProblem(data.next, user.email);
  if (problem) throw new HttpError(400, problem);
  if (verifyPassword(data.next, user.pass_hash)) throw new HttpError(400, "A nova senha precisa ser diferente da atual.");
  q("UPDATE users SET pass_hash = ?, pass_changed_at = ? WHERE id = ?").run(hashPassword(data.next), now(), user.id);
  q("DELETE FROM sessions WHERE user_id = ?").run(user.id); // derruba todas as sessões
  audit("password_change", { userId: user.id, ip });
  const csrf = createSession(res, user, req);
  return { ok: true, csrf };
});

route("POST", "/api/me/2fa/setup", USER, async ({ user }) => {
  if (user.totp_secret) throw new HttpError(400, "2FA já está ativo.");
  const secret = newTotpSecret();
  pendingTotp.set(user.id, { secret, exp: now() + 10 * 60_000 });
  const label = encodeURIComponent(`VOGA:${user.email}`);
  return { secret, uri: `otpauth://totp/${label}?secret=${secret}&issuer=VOGA&algorithm=SHA1&digits=6&period=30` };
});

route("POST", "/api/me/2fa/enable", USER, async ({ user, body, ip }) => {
  const { code } = validate(body, { code: { type: "string", pattern: /^\d{6}$/ } });
  const wait = limits.sensitive.take(`u${user.id}`);
  if (wait) throw new HttpError(429, "Muitas tentativas. Aguarde.", { retryAfter: wait });
  const pending = pendingTotp.get(user.id);
  if (!pending || pending.exp < now()) throw new HttpError(400, "Configuração expirou. Comece de novo.");
  const counter = verifyTotp(pending.secret, code);
  if (counter === null) throw new HttpError(400, "Código inválido. Confira o horário do celular.");
  pendingTotp.delete(user.id);
  q("UPDATE users SET totp_secret = ?, totp_last = ? WHERE id = ?").run(encrypt(pending.secret), counter, user.id);
  audit("2fa_enable", { userId: user.id, ip });
  return { user: publicUser(q("SELECT * FROM users WHERE id = ?").get(user.id)) };
});

route("POST", "/api/me/2fa/disable", USER, async ({ user, body, ip }) => {
  const data = validate(body, { password: { type: "string", max: 128, trim: false }, code: { type: "string", pattern: /^\d{6}$/ } });
  stepUp(user, data.password, ip);
  if (!user.totp_secret || verifyTotp(decrypt(user.totp_secret), data.code, user.totp_last) === null) throw new HttpError(400, "Código inválido.");
  q("UPDATE users SET totp_secret = NULL, totp_last = -1 WHERE id = ?").run(user.id);
  audit("2fa_disable", { userId: user.id, ip });
  return { user: publicUser(q("SELECT * FROM users WHERE id = ?").get(user.id)) };
});

route("GET", "/api/me/sessions", USER, async ({ user, session }) => ({
  sessions: q("SELECT id_hash, created_at, last_seen, ip, ua FROM sessions WHERE user_id = ? ORDER BY last_seen DESC").all(user.id)
    .map((s) => ({ current: s.id_hash === session.id_hash, createdAt: s.created_at, lastSeen: s.last_seen, ip: s.ip, ua: s.ua })),
}));

route("POST", "/api/me/sessions/revoke-others", USER, async ({ user, session, ip }) => {
  q("DELETE FROM sessions WHERE user_id = ? AND id_hash <> ?").run(user.id, session.id_hash);
  audit("sessions_revoked", { userId: user.id, ip });
  return { ok: true };
});

route("GET", "/api/me/export", USER, async ({ user, res }) => {
  const data = {
    exportedAt: new Date().toISOString(),
    profile: publicUser(user),
    cards: q("SELECT lang, front, back, custom, reps, interval, due, created_at FROM cards WHERE user_id = ?").all(user.id),
    usage: q("SELECT day, ai, xp FROM usage WHERE user_id = ?").all(user.id),
    securityLog: q("SELECT at, action, ip FROM audit WHERE user_id = ? ORDER BY at DESC LIMIT 500").all(user.id),
  };
  res.setHeader("Content-Disposition", 'attachment; filename="voga-meus-dados.json"');
  return data;
});

route("POST", "/api/me/delete", USER, async ({ user, body, res, ip }) => {
  const { password } = validate(body, { password: { type: "string", max: 128, trim: false } });
  stepUp(user, password, ip);
  if (user.role === "admin" && q("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND disabled = 0").get().n <= 1) {
    throw new HttpError(400, "Você é o único admin. Promova outro admin antes de excluir a conta.");
  }
  audit("account_deleted", { userId: user.id, ip });
  q("DELETE FROM users WHERE id = ?").run(user.id);
  res.setHeader("Set-Cookie", sessionCookie("", 0));
  return { ok: true };
});

// ---------- Planos ----------
route("POST", "/api/plan/checkout", USER, async ({ user, body, ip }) => {
  const { plan } = validate(body, { plan: { type: "string", enum: PLAN_IDS } });
  if (PAYMENTS_MODE !== "demo") {
    throw new HttpError(501, "Pagamentos ainda não configurados. Integre um provedor (Stripe/Mercado Pago) com webhook assinado.");
  }
  const until = plan === "free" ? null : now() + 30 * 864e5;
  let list = langsOf(user).slice(0, PLANS[plan].languages);
  q("UPDATE users SET plan = ?, plan_until = ?, langs = ?, lang = ? WHERE id = ?").run(
    plan, until, JSON.stringify(list), list.includes(user.lang) ? user.lang : list[0], user.id,
  );
  audit("plan_change", { userId: user.id, actorId: user.id, ip, detail: { from: user.plan, to: plan, mode: "demo" } });
  return { user: publicUser(q("SELECT * FROM users WHERE id = ?").get(user.id)) };
});

// ---------- Conteúdo ----------
route("GET", "/api/content/:lang", USER, async ({ user, params }) => {
  requireLang(user, params.lang);
  const c = CONTENT[params.lang];
  const extra = q("SELECT id, title, youtube_id, kind, level FROM videos WHERE lang = ? ORDER BY created_at DESC").all(params.lang);
  return {
    slang: c.slang, real: c.real, listening: c.listening,
    videos: [
      ...extra.map((x) => ({ id: x.id, title: x.title, youtubeId: x.youtube_id, kind: x.kind, level: x.level })),
      ...c.videos.map((x) => ({ title: x.title, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(x.query)}`, kind: x.kind, level: x.level })),
    ],
  };
});

route("POST", "/api/chat", USER, async ({ user, body }) => {
  const data = validate(body, {
    lang: { type: "string", enum: LANG_CODES },
    mode: { type: "string", enum: Object.keys(MODES) },
    scenario: { type: "string", enum: SCENARIOS, optional: true },
    voice: { type: "bool", optional: true },
    history: {
      type: "array", max: 20,
      of: { role: { type: "string", enum: ["user", "assistant"] }, text: { type: "string", min: 1, max: 1000 } },
    },
  });
  requireLang(user, data.lang);
  const plan = PLANS[user.plan] || PLANS.free;
  if (!plan.modes.includes(data.mode)) throw new HttpError(403, `O modo “${MODES[data.mode].name}” faz parte de um plano superior.`, { code: "plan_limit" });
  const wait = limits.chat.take(`u${user.id}`);
  if (wait) throw new HttpError(429, "Calma! Muitas mensagens seguidas.", { retryAfter: wait });
  const use = usageToday(user.id);
  if (use.ai >= plan.aiPerDay) throw new HttpError(402, `Você usou as ${plan.aiPerDay} mensagens de hoje. Volte amanhã ou faça upgrade.`, { code: "plan_limit" });
  q("INSERT INTO usage (user_id, day, ai) VALUES (?,?,1) ON CONFLICT(user_id, day) DO UPDATE SET ai = ai + 1").run(user.id, today());
  const answer = await tutorReply({ ...data, level: user.level, mascot: user.mascot });
  addXp(user, 3);
  return { ...answer, today: { ai: use.ai + 1, aiLimit: plan.aiPerDay } };
});

route("POST", "/api/xp", USER, async ({ user, body }) => {
  const { kind, ok } = validate(body, { kind: { type: "string", enum: ["listening", "pronuncia", "girias"] }, ok: { type: "bool" } });
  const use = usageToday(user.id);
  if (use.xp >= 600) return { gained: 0 }; // teto diário contra abuso
  const gained = ok ? 5 : 1;
  addXp(user, gained);
  void kind;
  return { gained };
});

// ---------- Memorização ----------
route("GET", "/api/srs/:lang", USER, async ({ user, params }) => {
  requireLang(user, params.lang);
  seedCards(user, params.lang);
  const due = q("SELECT id, front, back, custom, reps, interval FROM cards WHERE user_id = ? AND lang = ? AND due <= ? ORDER BY due LIMIT 50")
    .all(user.id, params.lang, now());
  const stats = q(`SELECT COUNT(*) AS total, SUM(CASE WHEN interval >= 21 THEN 1 ELSE 0 END) AS mastered,
                   SUM(custom) AS custom FROM cards WHERE user_id = ? AND lang = ?`).get(user.id, params.lang);
  const custom = q("SELECT id, front, back, interval, due FROM cards WHERE user_id = ? AND lang = ? AND custom = 1 ORDER BY created_at DESC LIMIT 200")
    .all(user.id, params.lang);
  return { due, custom, stats: { total: stats.total || 0, mastered: stats.mastered || 0, custom: stats.custom || 0, due: due.length } };
});

route("POST", "/api/srs/review", USER, async ({ user, body }) => {
  const { id, grade } = validate(body, { id: { type: "int", min: 1 }, grade: { type: "int", min: 0, max: 3 } });
  const card = q("SELECT * FROM cards WHERE id = ? AND user_id = ?").get(id, user.id);
  if (!card) throw new HttpError(404, "Cartão não encontrado.");
  const next = schedule(card, grade);
  q("UPDATE cards SET ease = ?, interval = ?, reps = ?, lapses = ?, due = ? WHERE id = ?").run(next.ease, next.interval, next.reps, next.lapses, next.due, id);
  addXp(user, grade === 0 ? 1 : 2);
  return { interval: next.interval };
});

route("POST", "/api/srs/cards", USER, async ({ user, body }) => {
  const data = validate(body, {
    lang: { type: "string", enum: LANG_CODES },
    front: { type: "string", min: 1, max: 200 },
    back: { type: "string", min: 1, max: 300 },
  });
  requireLang(user, data.lang);
  const max = (PLANS[user.plan] || PLANS.free).customCards;
  const count = q("SELECT COUNT(*) AS n FROM cards WHERE user_id = ? AND custom = 1").get(user.id).n;
  if (count >= max) throw new HttpError(403, `Seu plano permite ${max} cartões próprios.`, { code: "plan_limit" });
  try {
    q("INSERT INTO cards (user_id, lang, card_key, front, back, custom, due, created_at) VALUES (?,?,?,?,?,1,?,?)").run(
      user.id, data.lang, `u:${sha256(data.front.toLowerCase()).slice(0, 24)}`, data.front, data.back, now(), now(),
    );
  } catch {
    throw new HttpError(409, "Você já tem esse cartão.");
  }
  return { ok: true };
});

route("DELETE", "/api/srs/cards/:id", USER, async ({ user, params }) => {
  const id = Number(params.id);
  if (!Number.isInteger(id)) throw new HttpError(400, "ID inválido.");
  const info = q("DELETE FROM cards WHERE id = ? AND user_id = ? AND custom = 1").run(id, user.id);
  if (!info.changes) throw new HttpError(404, "Cartão não encontrado.");
  return { ok: true };
});

// ---------- Admin ----------
route("GET", "/api/admin/stats", ADMIN, async () => {
  const day = today();
  const byPlan = Object.fromEntries(PLAN_IDS.map((p) => [p, 0]));
  for (const r of q("SELECT plan, COUNT(*) AS n FROM users WHERE role = 'user' GROUP BY plan").all()) byPlan[r.plan] = r.n; // admins não contam como receita
  const days = q(`SELECT day, COUNT(*) AS users, SUM(ai) AS ai FROM usage WHERE day >= ? GROUP BY day ORDER BY day`)
    .all(new Date(Date.now() - 13 * 864e5).toLocaleDateString("sv-SE"));
  const mrr = Object.entries(byPlan).reduce((sum, [p, n]) => sum + (PLANS[p]?.price || 0) * n, 0);
  return {
    users: q("SELECT COUNT(*) AS n FROM users").get().n,
    activeToday: q("SELECT COUNT(*) AS n FROM usage WHERE day = ?").get(day).n,
    aiToday: q("SELECT COALESCE(SUM(ai),0) AS n FROM usage WHERE day = ?").get(day).n,
    newWeek: q("SELECT COUNT(*) AS n FROM users WHERE created_at >= ?").get(now() - 7 * 864e5).n,
    failedLogins24h: q("SELECT COUNT(*) AS n FROM audit WHERE action IN ('login_fail','login_lockout','2fa_fail') AND at >= ?").get(now() - 864e5).n,
    byPlan, mrr, days,
  };
});

route("GET", "/api/admin/users", ADMIN, async ({ url }) => {
  const search = String(url.searchParams.get("q") || "").slice(0, 100);
  const page = Math.max(0, Math.min(10_000, Number(url.searchParams.get("page")) || 0));
  const like = `%${search.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  const rows = q(`SELECT id, email, name, role, plan, plan_until, disabled, xp, streak, last_active, created_at,
                  totp_secret IS NOT NULL AS twofa, locked_until FROM users
                  WHERE email LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\' ORDER BY created_at DESC LIMIT 25 OFFSET ?`)
    .all(like, like, page * 25);
  const total = q("SELECT COUNT(*) AS n FROM users WHERE email LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\'").get(like, like).n;
  return { users: rows.map((r) => ({ ...r, twofa: Boolean(r.twofa), disabled: Boolean(r.disabled), locked: r.locked_until > now() })), total, page };
});

route("PATCH", "/api/admin/users/:id", ADMIN, async ({ user, params, body, ip }) => {
  const id = Number(params.id);
  const data = validate(body, {
    plan: { type: "string", enum: PLAN_IDS, optional: true },
    disabled: { type: "bool", optional: true },
    role: { type: "string", enum: ["user", "admin"], optional: true },
    unlock: { type: "bool", optional: true },
    password: { type: "string", max: 128, trim: false, optional: true },
  });
  const target = q("SELECT * FROM users WHERE id = ?").get(id);
  if (!target) throw new HttpError(404, "Usuário não encontrado.");
  if (target.id === user.id && (data.role === "user" || data.disabled)) throw new HttpError(400, "Você não pode rebaixar ou desativar a si mesmo.");
  if (data.role && data.role !== target.role) {
    if (!data.password) throw new HttpError(403, "Confirme sua senha para mudar permissões.", { code: "stepup" });
    stepUp(user, data.password, ip);
  }
  if (data.plan) {
    const list = langsOf(target).slice(0, PLANS[data.plan].languages);
    q("UPDATE users SET plan = ?, plan_until = ?, langs = ?, lang = ? WHERE id = ?").run(
      data.plan, data.plan === "free" ? null : now() + 30 * 864e5, JSON.stringify(list), list.includes(target.lang) ? target.lang : list[0], id,
    );
  }
  if (data.disabled !== undefined) {
    q("UPDATE users SET disabled = ? WHERE id = ?").run(data.disabled ? 1 : 0, id);
    if (data.disabled) q("DELETE FROM sessions WHERE user_id = ?").run(id);
  }
  if (data.role) {
    q("UPDATE users SET role = ? WHERE id = ?").run(data.role, id);
    q("DELETE FROM sessions WHERE user_id = ? ").run(id); // força novo login com o novo papel
  }
  if (data.unlock) q("UPDATE users SET failed_logins = 0, locked_until = 0 WHERE id = ?").run(id);
  const { password, ...logged } = data;
  void password;
  audit("admin_update_user", { userId: id, actorId: user.id, ip, detail: logged });
  return { ok: true };
});

route("POST", "/api/admin/users/:id/logout", ADMIN, async ({ user, params, ip }) => {
  const id = Number(params.id);
  q("DELETE FROM sessions WHERE user_id = ?").run(id);
  audit("admin_force_logout", { userId: id, actorId: user.id, ip });
  return { ok: true };
});

route("GET", "/api/admin/audit", ADMIN, async ({ url }) => {
  const page = Math.max(0, Math.min(10_000, Number(url.searchParams.get("page")) || 0));
  const rows = q(`SELECT a.at, a.action, a.detail, a.ip, u.email AS user, x.email AS actor FROM audit a
                  LEFT JOIN users u ON u.id = a.user_id LEFT JOIN users x ON x.id = a.actor_id
                  ORDER BY a.id DESC LIMIT 50 OFFSET ?`).all(page * 50);
  return { rows, page };
});

route("GET", "/api/admin/videos", ADMIN, async () => ({
  videos: q("SELECT id, lang, title, youtube_id, kind, level, created_at FROM videos ORDER BY created_at DESC").all(),
}));

function youtubeId(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  let id = null;
  if (["www.youtube.com", "youtube.com", "m.youtube.com"].includes(u.hostname)) {
    id = u.pathname === "/watch" ? u.searchParams.get("v") : (u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/) || [])[1];
  } else if (u.hostname === "youtu.be") id = u.pathname.slice(1);
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

route("POST", "/api/admin/videos", ADMIN, async ({ user, body, ip }) => {
  const data = validate(body, {
    lang: { type: "string", enum: LANG_CODES },
    title: { type: "string", min: 3, max: 120 },
    url: { type: "string", max: 300 },
    kind: { type: "string", enum: ["fala de rua", "gírias", "pronúncia", "listening", "sotaques", "série", "cultura", "fala real"] },
    level: { type: "string", enum: LEVELS },
  });
  const id = youtubeId(data.url);
  if (!id) throw new HttpError(400, "Use um link do YouTube válido (https).");
  q("INSERT INTO videos (lang, title, youtube_id, kind, level, created_by, created_at) VALUES (?,?,?,?,?,?,?)").run(
    data.lang, data.title, id, data.kind, data.level, user.id, now(),
  );
  audit("admin_video_add", { actorId: user.id, ip, detail: { lang: data.lang, id } });
  return { ok: true };
});

route("DELETE", "/api/admin/videos/:id", ADMIN, async ({ user, params, ip }) => {
  const info = q("DELETE FROM videos WHERE id = ?").run(Number(params.id));
  if (!info.changes) throw new HttpError(404, "Vídeo não encontrado.");
  audit("admin_video_delete", { actorId: user.id, ip, detail: { id: Number(params.id) } });
  return { ok: true };
});

// ---------- Arquivos estáticos ----------
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json", ".json": "application/json",
};

function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return sendJson(res, 400, { error: "URL inválida." });
  }
  if (rel.includes("\0")) return sendJson(res, 400, { error: "URL inválida." });
  let file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep) && file !== PUBLIC_DIR) return sendJson(res, 403, { error: "Proibido." });
  if (!path.extname(file)) file = path.join(PUBLIC_DIR, "index.html"); // rotas do app (SPA)
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Não encontrado");
    }
    const ext = path.extname(file);
    const modified = st.mtime.toUTCString();
    // no-cache + Last-Modified: o navegador sempre revalida, então atualizações aparecem na hora.
    if (req.headers["if-modified-since"] === modified) {
      res.writeHead(304, { "Cache-Control": "no-cache", "Last-Modified": modified });
      return res.end();
    }
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "Last-Modified": modified,
      "Content-Length": st.size,
    });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

// ---------- Servidor ----------
function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return req.headers["sec-fetch-site"] ? req.headers["sec-fetch-site"] === "same-origin" : true;
  const host = req.headers.host;
  return origin === PUBLIC_ORIGIN || (!PROD && (origin === `http://${host}` || origin === `https://${host}`));
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  const ip = clientIp(req);
  const url = new URL(req.url, "http://localhost");
  const started = now();

  try {
    const wait = limits.global.take(ip);
    if (wait) throw new HttpError(429, "Muitas requisições.", { retryAfter: wait });

    if (!url.pathname.startsWith("/api/")) {
      if (req.method !== "GET" && req.method !== "HEAD") throw new HttpError(405, "Método não permitido.");
      return serveStatic(req, res, url.pathname);
    }

    const match = routes.find((r) => r.method === req.method && r.re.test(url.pathname));
    if (!match) throw new HttpError(404, "Rota não encontrada.");
    const params = Object.fromEntries(match.keys.map((k, i) => [k, decodeURIComponent(url.pathname.match(match.re)[i + 1])]));

    const mutating = req.method !== "GET" && req.method !== "HEAD";
    if (mutating) {
      // Anti-CSRF camada 1: só aceitamos mutações da nossa própria origem + cabeçalho customizado
      // (que força preflight CORS, e não liberamos CORS para ninguém).
      if (!originAllowed(req) || req.headers["x-requested-with"] !== "voga") throw new HttpError(403, "Origem não permitida.");
    }

    let ctx = { req, res, url, params, ip, user: null, session: null, body: {} };
    if (match.auth) {
      const loaded = loadSession(req);
      if (!loaded) throw new HttpError(401, "Faça login para continuar.", { code: "auth" });
      ctx.user = loaded.user;
      ctx.session = loaded.session;
      // Anti-CSRF camada 2: token sincronizado por sessão.
      if (mutating && !safeEqual(req.headers["x-csrf-token"] || "", loaded.session.csrf)) throw new HttpError(403, "Token de segurança inválido. Recarregue a página.", { code: "csrf" });
      if (match.admin) {
        if (ctx.user.role !== "admin") throw new HttpError(403, "Acesso restrito.");
        if (PROD && !ctx.user.totp_secret) throw new HttpError(403, "Admins precisam ativar a verificação em duas etapas (2FA).", { code: "need_2fa" });
      }
    }
    if (mutating && req.method !== "DELETE") ctx.body = await readJson(req);

    const result = await match.handler(ctx);
    sendJson(res, 200, result);
  } catch (err) {
    let status = 500, payload = { error: "Erro interno. Tente novamente." };
    if (err instanceof HttpError) {
      status = err.status;
      const { close, ...extra } = err.extra;
      payload = { error: err.message, ...extra };
      if (extra.retryAfter) res.setHeader("Retry-After", String(extra.retryAfter));
      if (close) res.setHeader("Connection", "close");
    } else if (err instanceof ValidationError) {
      status = 400;
      payload = { error: err.message };
    } else {
      console.error("[erro]", req.method, url.pathname, err);
    }
    if (!res.headersSent) sendJson(res, status, payload);
    else res.end();
  } finally {
    if (url.pathname.startsWith("/api/")) {
      console.log(`${new Date().toISOString()} ${req.method} ${url.pathname} ${res.statusCode} ${now() - started}ms`);
    }
  }
});

server.headersTimeout = 15_000;
server.requestTimeout = 30_000;
server.keepAliveTimeout = 5_000;
server.listen(PORT, () => {
  console.log(`\n  VOGA rodando em http://localhost:${PORT}  (${PROD ? "produção" : "desenvolvimento"}, pagamentos: ${PAYMENTS_MODE})\n`);
});

export { server };
