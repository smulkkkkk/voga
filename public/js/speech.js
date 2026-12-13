// Voz: síntese (todos os navegadores), reconhecimento (Chrome/Edge/Safari) e gravação (todos).
const synth = window.speechSynthesis;
let voices = [];
const loadVoices = () => (voices = synth ? synth.getVoices() : []);
if (synth) {
  loadVoices();
  synth.addEventListener?.("voiceschanged", loadVoices);
}

export const canSpeak = () => Boolean(synth);
export const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;
export const canRecognize = () => Boolean(Recognition);
export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// Preferências de voz por idioma, guardadas só neste navegador.
const PREF_KEY = "voga.voice";
const readPrefs = () => { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } };
export function getVoicePref(bcp47) {
  const p = readPrefs()[bcp47.split("-")[0]] || {};
  return { name: typeof p.name === "string" ? p.name : "", rate: Number(p.rate) || 1, pitch: Number.isFinite(+p.pitch) && p.pitch !== null && p.pitch !== "" ? +p.pitch : null };
}
export function setVoicePref(bcp47, pref) {
  const all = readPrefs();
  all[bcp47.split("-")[0]] = { ...getVoicePref(bcp47), ...pref };
  try { localStorage.setItem(PREF_KEY, JSON.stringify(all)); } catch {}
}
export function listVoices(bcp47) {
  if (!voices.length) loadVoices();
  const base = bcp47.split("-")[0];
  return voices.filter((v) => v.lang?.toLowerCase().replace("_", "-").startsWith(base));
}
export function onVoicesChanged(fn) {
  synth?.addEventListener?.("voiceschanged", fn);
  return () => synth?.removeEventListener?.("voiceschanged", fn);
}

function pickVoice(bcp47) {
  if (!voices.length) loadVoices();
  const base = bcp47.split("-")[0];
  const chosen = getVoicePref(bcp47).name;
  return (chosen && voices.find((v) => v.name === chosen && v.lang?.toLowerCase().startsWith(base)))
    || voices.find((v) => v.lang === bcp47) || voices.find((v) => v.lang?.toLowerCase().startsWith(base)) || null;
}

export function hasVoiceFor(bcp47) {
  return Boolean(pickVoice(bcp47));
}

export function speak(text, bcp47, { rate = 1, pitch = 1, onstart, onend } = {}) {
  return new Promise((resolve) => {
    if (!synth) return resolve();
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = bcp47;
    const voice = pickVoice(bcp47);
    if (voice) u.voice = voice;
    const pref = getVoicePref(bcp47);
    u.rate = Math.min(2, Math.max(0.4, rate * pref.rate));
    u.pitch = pref.pitch ?? pitch;
    u.onstart = () => onstart?.();
    const done = () => {
      onend?.();
      resolve();
    };
    u.onend = done;
    u.onerror = done;
    synth.speak(u);
  });
}
export const stopSpeaking = () => synth?.cancel();

export function listen(bcp47) {
  return new Promise((resolve, reject) => {
    if (!Recognition) return reject(new Error("unsupported"));
    const rec = new Recognition();
    rec.lang = bcp47;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let heard = "";
    rec.onresult = (e) => (heard = e.results[0][0].transcript);
    rec.onerror = (e) => reject(new Error(e.error || "erro"));
    rec.onend = () => resolve(heard);
    rec.start();
  });
}

// Gravação para comparar sua voz com a do nativo (funciona no Firefox).
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.start();
  return () =>
    new Promise((resolve) => {
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        resolve(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" })));
      };
      rec.stop();
    });
}

// ---------- Comparação de frases (pronúncia e ditado) ----------
export const normalize = (t) =>
  t.toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
const strip = (w) => w.normalize("NFD").replace(/\p{M}/gu, "");

// Alinha palavras (Levenshtein) e marca quais da frase-alvo foram ditas/escritas certo.
export function compare(target, said, { ignoreAccents = false } = {}) {
  const A = normalize(target).split(" ").filter(Boolean);
  const B = normalize(said).split(" ").filter(Boolean);
  const eq = (a, b) => (ignoreAccents ? strip(a) === strip(b) : a === b);
  const dp = Array.from({ length: A.length + 1 }, (_, i) => Array.from({ length: B.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= A.length; i++)
    for (let j = 1; j <= B.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (eq(A[i - 1], B[j - 1]) ? 0 : 1));
  const marks = new Array(A.length).fill(false);
  let i = A.length, j = B.length;
  while (i > 0 && j > 0) {
    if (eq(A[i - 1], B[j - 1]) && dp[i][j] === dp[i - 1][j - 1]) {
      marks[i - 1] = true;
      i--; j--;
    } else if (dp[i][j] === dp[i - 1][j - 1] + 1) { i--; j--; }
    else if (dp[i][j] === dp[i - 1][j] + 1) i--;
    else j--;
  }
  const hits = marks.filter(Boolean).length;
  const score = A.length ? Math.round((hits / A.length) * 100 - Math.max(0, B.length - A.length) * 3) : 0;
  const words = normalize(target).split(" ").filter(Boolean).map((w, k) => ({ w, ok: marks[k] }));
  return { score: Math.max(0, Math.min(100, score)), words };
}
