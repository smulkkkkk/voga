// Testes de segurança e regras de negócio. Rodar: npm test
// Sobe o servidor num diretório temporário e numa porta própria.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { totpNow, setMasterKey, decrypt } from "../lib/security.js";
import { DatabaseSync } from "node:sqlite";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 5300 + Math.floor(Math.random() * 500);
const BASE = `http://localhost:${PORT}`;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), "voga-test-"));
let proc;

before(async () => {
  proc = spawn(process.execPath, ["--disable-warning=ExperimentalWarning", "server.js"], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), VOGA_DATA_DIR: DATA, NODE_ENV: "development", PAYMENTS_MODE: "demo", SIGNUP_LIMIT_PER_HOUR: "100", ANTHROPIC_API_KEY: "" },
    stdio: "ignore",
  });
  for (let i = 0; i < 50; i++) {
    try {
      await fetch(`${BASE}/api/catalog`);
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error("servidor não subiu");
});
after(async () => {
  if (proc && proc.exitCode === null) {
    const exited = new Promise((r) => proc.once("exit", r));
    proc.kill();
    await exited;
  }
  // No Windows o arquivo do banco pode ficar preso por alguns ms depois do processo sair.
  fs.rmSync(DATA, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

class Client {
  cookie = "";
  csrf = "";
  async call(method, url, body, extra = {}) {
    const headers = { Origin: BASE, "X-Requested-With": "voga", ...extra };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.cookie) headers.Cookie = this.cookie;
    if (this.csrf && method !== "GET") headers["X-CSRF-Token"] = this.csrf;
    const res = await fetch(BASE + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: "manual" });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    const data = await res.json().catch(() => ({}));
    if (data.csrf) this.csrf = data.csrf;
    return { status: res.status, data, headers: res.headers };
  }
}
const PASS = "Senha#Forte2026";
let n = 0;
async function newUser() {
  const c = new Client();
  const r = await c.call("POST", "/api/auth/signup", { name: "Teste", email: `u${++n}-${Date.now()}@ex.com`, password: PASS });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  c.email = r.data.user.email;
  c.id = r.data.user.id;
  return c;
}

test("cabeçalhos de segurança", async () => {
  const res = await fetch(`${BASE}/`);
  const csp = res.headers.get("content-security-policy");
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
  assert.equal(res.headers.get("x-frame-options"), "DENY");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
});

test("cookie de sessão é HttpOnly e SameSite=Strict", async () => {
  const res = await fetch(`${BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: BASE, "X-Requested-With": "voga" },
    body: JSON.stringify({ name: "Cookie", email: `cookie${Date.now()}@ex.com`, password: PASS }),
  });
  const set = res.headers.get("set-cookie");
  assert.match(set, /HttpOnly/);
  assert.match(set, /SameSite=Strict/);
});

test("senha fraca é recusada", async () => {
  const c = new Client();
  for (const pw of ["123", "abcdefghij", "1234567890", "aaaaaaaaaA1"]) {
    const r = await c.call("POST", "/api/auth/signup", { name: "X", email: `weak${Date.now()}@ex.com`, password: pw });
    assert.equal(r.status, 400, pw);
  }
});

test("senha não é guardada em texto puro", async () => {
  const c = await newUser();
  const db = new DatabaseSync(path.join(DATA, "voga.db"));
  const row = db.prepare("SELECT pass_hash FROM users WHERE id = ?").get(c.id);
  db.close();
  assert.ok(row.pass_hash.startsWith("scrypt$"));
  assert.ok(!row.pass_hash.includes(PASS));
});

test("CSRF: sem cabeçalho customizado, origem estranha ou token = bloqueado", async () => {
  const c = await newUser();
  assert.equal((await c.call("PATCH", "/api/me", { name: "Hack" }, { "X-Requested-With": "" })).status, 403);
  assert.equal((await c.call("PATCH", "/api/me", { name: "Hack" }, { Origin: "https://evil.example" })).status, 403);
  const token = c.csrf;
  c.csrf = "";
  assert.equal((await c.call("PATCH", "/api/me", { name: "Hack" })).status, 403);
  c.csrf = token;
  assert.equal((await c.call("PATCH", "/api/me", { name: "Legit" })).status, 200);
});

test("campos extras e tipos errados são recusados (mass assignment)", async () => {
  const c = await newUser();
  assert.equal((await c.call("PATCH", "/api/me", { role: "admin" })).status, 400);
  assert.equal((await c.call("PATCH", "/api/me", { plan: "pro" })).status, 400);
  assert.equal((await c.call("PATCH", "/api/me", { dailyGoal: "999; DROP TABLE users" })).status, 400);
  const me = await c.call("GET", "/api/me");
  assert.equal(me.data.user.role, "user");
});

test("injeção SQL no login não quebra nada", async () => {
  const c = new Client();
  const r = await c.call("POST", "/api/auth/login", { email: "' OR 1=1 --", password: "x" });
  assert.equal(r.status, 401);
});

test("bloqueio de conta após 5 senhas erradas", async () => {
  const u = await newUser();
  const c = new Client();
  for (let i = 0; i < 5; i++) await c.call("POST", "/api/auth/login", { email: u.email, password: "errada-123" }, { "X-Forwarded-For": `10.0.0.${i}` });
  const r = await c.call("POST", "/api/auth/login", { email: u.email, password: PASS });
  assert.equal(r.status, 423);
});

test("usuário comum não acessa admin", async () => {
  const c = await newUser();
  assert.equal((await c.call("GET", "/api/admin/stats")).status, 403);
  assert.equal((await c.call("GET", "/api/admin/users")).status, 403);
});

test("sem login: 401", async () => {
  const c = new Client();
  assert.equal((await c.call("GET", "/api/me")).status, 401);
  assert.equal((await c.call("GET", "/api/srs/en")).status, 401);
});

test("travessia de diretório é bloqueada", async () => {
  for (const p of ["/..%2f..%2fserver.js", "/%2e%2e/%2e%2e/package.json", "/css/..%2f..%2f..%2fdata%2fvoga.db"]) {
    const res = await fetch(BASE + p);
    assert.ok([400, 403, 404].includes(res.status), `${p} -> ${res.status}`);
    const text = await res.text();
    assert.ok(!text.includes("createServer") && !text.includes('"name": "voga"'));
  }
});

test("corpo grande demais é recusado", async () => {
  const c = await newUser();
  const r = await c.call("PATCH", "/api/me", { name: "x".repeat(40_000) });
  assert.equal(r.status, 413);
});

test("IDOR: não dá para apagar cartão de outra pessoa", async () => {
  const a = await newUser();
  const b = await newUser();
  await a.call("POST", "/api/srs/cards", { lang: "en", front: "secret", back: "segredo" });
  const list = await a.call("GET", "/api/srs/en");
  const id = list.data.custom[0].id;
  assert.equal((await b.call("DELETE", `/api/srs/cards/${id}`)).status, 404);
  assert.equal((await b.call("POST", "/api/srs/review", { id, grade: 2 })).status, 404);
});

test("plano grátis: limites aplicados no servidor", async () => {
  const c = await newUser();
  assert.equal((await c.call("POST", "/api/me/langs", { lang: "es" })).status, 403);
  assert.equal((await c.call("GET", "/api/content/es")).status, 403);
  const r = await c.call("POST", "/api/chat", { lang: "en", mode: "situacoes", history: [{ role: "user", text: "hi" }] });
  assert.equal(r.status, 403);
  const ok = await c.call("POST", "/api/chat", { lang: "en", mode: "livre", history: [{ role: "user", text: "hi" }] });
  assert.equal(ok.status, 200);
  assert.ok(ok.data.reply);
});

test("2FA: ativar, exigir no login e recusar código reutilizado", async () => {
  const c = await newUser();
  const setup = await c.call("POST", "/api/me/2fa/setup", {});
  assert.equal(setup.status, 200);
  const enable = await c.call("POST", "/api/me/2fa/enable", { code: totpNow(setup.data.secret) });
  assert.equal(enable.status, 200, JSON.stringify(enable.data));

  // segredo guardado criptografado
  setMasterKey(fs.readFileSync(path.join(DATA, ".secret"), "utf8"));
  const db = new DatabaseSync(path.join(DATA, "voga.db"));
  const row = db.prepare("SELECT totp_secret FROM users WHERE id = ?").get(c.id);
  db.close();
  assert.notEqual(row.totp_secret, setup.data.secret);
  assert.equal(decrypt(row.totp_secret), setup.data.secret);

  const fresh = new Client();
  const step1 = await fresh.call("POST", "/api/auth/login", { email: c.email, password: PASS });
  assert.equal(step1.data.need2fa, true);
  assert.equal((await fresh.call("GET", "/api/me")).status, 401);
  // o mesmo código já usado na ativação não vale de novo (anti-replay)
  const replay = await fresh.call("POST", "/api/auth/2fa", { ticket: step1.data.ticket, code: totpNow(setup.data.secret) });
  assert.equal(replay.status, 401);
});

test("trocar senha derruba as outras sessões", async () => {
  const a = await newUser();
  const other = new Client();
  await other.call("POST", "/api/auth/login", { email: a.email, password: PASS });
  assert.equal((await other.call("GET", "/api/me")).status, 200);
  const r = await a.call("POST", "/api/me/password", { current: PASS, next: "Nova#Senha2026" });
  assert.equal(r.status, 200);
  assert.equal((await other.call("GET", "/api/me")).status, 401);
  assert.equal((await a.call("GET", "/api/me")).status, 200);
});

test("logout invalida a sessão no servidor", async () => {
  const c = await newUser();
  const cookie = c.cookie;
  await c.call("POST", "/api/auth/logout", {});
  const stale = new Client();
  stale.cookie = cookie;
  assert.equal((await stale.call("GET", "/api/me")).status, 401);
});

test("excluir conta apaga os dados", async () => {
  const c = await newUser();
  assert.equal((await c.call("POST", "/api/me/delete", { password: "errada-123" })).status, 403);
  assert.equal((await c.call("POST", "/api/me/delete", { password: PASS })).status, 200);
  const again = new Client();
  assert.equal((await again.call("POST", "/api/auth/login", { email: c.email, password: PASS })).status, 401);
});
