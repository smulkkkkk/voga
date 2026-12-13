// Cria (ou promove) um administrador. Não existe admin padrão nem senha padrão.
// Uso:  npm run create-admin -- voce@email.com "Seu Nome"
// A senha é pedida no terminal sem aparecer na tela (ou via VOGA_ADMIN_PASSWORD, para automação).
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { openDb } from "../lib/db.js";
import { hashPassword, passwordProblem, EMAIL_RE } from "../lib/security.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
if (fs.existsSync(path.join(ROOT, ".env"))) process.loadEnvFile(path.join(ROOT, ".env"));
const DATA_DIR = process.env.VOGA_DATA_DIR || path.join(ROOT, "data");

const [email, name = "Admin"] = process.argv.slice(2);
if (!email || !EMAIL_RE.test(email)) {
  console.error('Uso: npm run create-admin -- voce@email.com "Seu Nome"');
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (ch) => {
      if (ch === "\r" || ch === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        process.stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") process.exit(130);
      else if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
      else value += ch;
    };
    stdin.on("data", onData);
  });
}

let password = process.env.VOGA_ADMIN_PASSWORD;
if (!password) {
  if (!process.stdin.isTTY) {
    console.error("Defina VOGA_ADMIN_PASSWORD ou rode em um terminal interativo.");
    process.exit(1);
  }
  password = await askHidden("Senha do admin (não aparece): ");
  const again = await askHidden("Repita a senha: ");
  if (password !== again) {
    console.error("As senhas não conferem.");
    process.exit(1);
  }
}
const problem = passwordProblem(password, email);
if (problem) {
  console.error("Senha fraca:", problem);
  process.exit(1);
}

const db = openDb(path.join(DATA_DIR, "voga.db"));
const existing = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase());
const now = Date.now();
if (existing) {
  db.prepare("UPDATE users SET role = 'admin', pass_hash = ?, pass_changed_at = ?, disabled = 0 WHERE id = ?").run(hashPassword(password), now, existing.id);
  db.prepare("DELETE FROM sessions WHERE user_id = ?").run(existing.id);
  console.log(`Usuário ${email} promovido a admin (senha redefinida).`);
} else {
  db.prepare(
    "INSERT INTO users (email, name, pass_hash, role, plan, created_at, pass_changed_at) VALUES (?,?,?,'admin','pro',?,?)",
  ).run(email.toLowerCase(), name, hashPassword(password), now, now);
  console.log(`Admin ${email} criado.`);
}
db.prepare("INSERT INTO audit (at, action, detail) VALUES (?, 'admin_created_cli', ?)").run(now, JSON.stringify({ email }));
console.log("Dica: ative o 2FA em Conta > Segurança. Em produção ele é obrigatório para admins.");
