// Primitivas de segurança da VOGA — tudo com o módulo `crypto` nativo do Node,
// sem dependências de terceiros (menos superfície de ataque na cadeia de pacotes).
import crypto from "node:crypto";

// ---------- Senhas (scrypt, memória alta, sal por usuário) ----------
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };
const KEYLEN = 64;

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password.normalize("NFKC"), salt, KEYLEN, SCRYPT);
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${hash.toString("base64")}`;
}

// Hash "falso" para gastar o mesmo tempo quando o e-mail não existe (evita enumeração por tempo).
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString("hex"));

export function verifyPassword(password, stored) {
  const record = typeof stored === "string" ? stored : DUMMY_HASH;
  const [alg, N, r, p, saltB64, hashB64] = record.split("$");
  if (alg !== "scrypt") return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = crypto.scryptSync(String(password).normalize("NFKC"), Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(N), r: Number(r), p: Number(p), maxmem: SCRYPT.maxmem,
  });
  const ok = crypto.timingSafeEqual(actual, expected);
  return typeof stored === "string" && ok;
}

const COMMON = new Set([
  "1234567890", "12345678910", "qwertyuiop", "password123", "senha12345", "senha123456", "1q2w3e4r5t",
  "abcdefghij", "iloveyou12", "brasil1234", "flamengo123", "corinthians", "palmeiras1", "admin12345",
  "voga123456", "aaaaaaaaaa", "0000000000", "1111111111", "minhasenha", "password1234", "qwerty12345",
]);

// Política: 10+ caracteres, não comum, não contém o e-mail, mistura mínima.
export function passwordProblem(password, email = "") {
  if (typeof password !== "string") return "Senha inválida.";
  if (password.length < 10) return "Use pelo menos 10 caracteres.";
  if (password.length > 128) return "Senha longa demais (máx. 128).";
  if (COMMON.has(password.toLowerCase())) return "Essa senha é muito comum. Escolha outra.";
  const user = email.split("@")[0].toLowerCase();
  if (user.length >= 4 && password.toLowerCase().includes(user)) return "A senha não pode conter seu e-mail.";
  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((re) => re.test(password)).length;
  if (kinds < 3) return "Misture pelo menos 3 tipos: minúsculas, MAIÚSCULAS, números ou símbolos.";
  if (/(.)\1{4,}/.test(password)) return "Evite repetir o mesmo caractere muitas vezes.";
  return null;
}

// ---------- Tokens ----------
export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");
export const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ---------- Criptografia de dados sensíveis em repouso (segredo do 2FA) ----------
// A chave mestra fica em data/.secret (fora do git) ou em VOGA_SECRET.
let masterKey = null;
export function setMasterKey(keyMaterial) {
  masterKey = crypto.createHash("sha256").update(keyMaterial).digest();
}
export function encrypt(plain) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", masterKey, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64")).join(".");
}
export function decrypt(boxed) {
  const [iv, tag, data] = boxed.split(".").map((s) => Buffer.from(s, "base64"));
  const decipher = crypto.createDecipheriv("aes-256-gcm", masterKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

// ---------- 2FA TOTP (RFC 6238), compatível com Google Authenticator, Authy, 1Password ----------
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32Encode(buf) {
  let bits = 0, value = 0, out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function base32Decode(str) {
  let bits = 0, value = 0;
  const out = [];
  for (const ch of str.replace(/=+$/, "").toUpperCase()) {
    const idx = B32.indexOf(ch);
    if (idx < 0) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}
export const newTotpSecret = () => base32Encode(crypto.randomBytes(20));

function hotp(secret, counter) {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const mac = crypto.createHmac("sha1", base32Decode(secret)).update(buf).digest();
  const off = mac[mac.length - 1] & 15;
  const code = ((mac.readUInt32BE(off) & 0x7fffffff) % 1_000_000).toString();
  return code.padStart(6, "0");
}
// Aceita ±1 janela de 30s. Retorna o contador usado (para impedir reuso do mesmo código).
export function verifyTotp(secret, code, lastCounter = -1) {
  if (!/^\d{6}$/.test(String(code))) return null;
  const now = Math.floor(Date.now() / 30000);
  for (const c of [now - 1, now, now + 1]) {
    if (c <= lastCounter) continue;
    if (safeEqual(hotp(secret, c), code)) return c;
  }
  return null;
}
export const totpNow = (secret) => hotp(secret, Math.floor(Date.now() / 30000)); // usado nos testes

// ---------- Limitador de taxa (janela deslizante em memória) ----------
export class RateLimiter {
  constructor(limit, windowMs) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.hits = new Map();
    setInterval(() => this.sweep(), 60_000).unref();
  }
  take(key) {
    const now = Date.now();
    const arr = (this.hits.get(key) || []).filter((t) => now - t < this.windowMs);
    if (arr.length >= this.limit) {
      this.hits.set(key, arr);
      return Math.ceil((this.windowMs - (now - arr[0])) / 1000);
    }
    arr.push(now);
    this.hits.set(key, arr);
    return 0;
  }
  reset(key) {
    this.hits.delete(key);
  }
  sweep() {
    const now = Date.now();
    for (const [k, arr] of this.hits) if (!arr.some((t) => now - t < this.windowMs)) this.hits.delete(k);
  }
}

// ---------- Validação de entrada (esquemas pequenos e estritos) ----------
export class ValidationError extends Error {}

export function validate(body, schema) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ValidationError("Corpo inválido.");
  const out = {};
  for (const key of Object.keys(body)) if (!(key in schema)) throw new ValidationError(`Campo não permitido: ${key}`);
  for (const [key, rule] of Object.entries(schema)) {
    let v = body[key];
    if (v === undefined || v === null || v === "") {
      if (rule.optional) continue;
      throw new ValidationError(`Campo obrigatório: ${rule.label || key}`);
    }
    switch (rule.type) {
      case "string":
        if (typeof v !== "string") throw new ValidationError(`${rule.label || key} inválido.`);
        v = v.normalize("NFC").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
        if (rule.trim !== false) v = v.trim();
        if (rule.min && v.length < rule.min) throw new ValidationError(`${rule.label || key}: mínimo ${rule.min} caracteres.`);
        if (rule.max && v.length > rule.max) throw new ValidationError(`${rule.label || key}: máximo ${rule.max} caracteres.`);
        if (rule.pattern && !rule.pattern.test(v)) throw new ValidationError(`${rule.label || key} em formato inválido.`);
        if (rule.enum && !rule.enum.includes(v)) throw new ValidationError(`${rule.label || key} inválido.`);
        break;
      case "int":
        if (!Number.isInteger(v)) throw new ValidationError(`${rule.label || key} deve ser inteiro.`);
        if (rule.min !== undefined && v < rule.min) throw new ValidationError(`${rule.label || key} muito baixo.`);
        if (rule.max !== undefined && v > rule.max) throw new ValidationError(`${rule.label || key} muito alto.`);
        break;
      case "bool":
        if (typeof v !== "boolean") throw new ValidationError(`${rule.label || key} inválido.`);
        break;
      case "array":
        if (!Array.isArray(v) || v.length > (rule.max ?? 50)) throw new ValidationError(`${rule.label || key} inválido.`);
        v = v.map((item) => validate(item, rule.of));
        break;
      default:
        throw new ValidationError("Regra desconhecida.");
    }
    out[key] = v;
  }
  return out;
}

export const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;
