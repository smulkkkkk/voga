// Cliente da API: envia o cabeçalho anti-CSRF e o token de sessão em toda mutação.
let csrf = null;
export const setCsrf = (token) => (csrf = token);

export class ApiError extends Error {
  constructor(status, data) {
    super(data?.error || "Erro inesperado.");
    this.status = status;
    this.code = data?.code;
    this.data = data;
  }
}

export async function api(method, url, body) {
  const headers = { "X-Requested-With": "voga" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (csrf && method !== "GET") headers["X-CSRF-Token"] = csrf;
  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), credentials: "same-origin" });
  } catch {
    throw new ApiError(0, { error: "Sem conexão com o servidor." });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && data.code === "auth") window.dispatchEvent(new CustomEvent("voga:logout"));
    throw new ApiError(res.status, data);
  }
  if (data.csrf) csrf = data.csrf;
  return data;
}

export const get = (url) => api("GET", url);
export const post = (url, body = {}) => api("POST", url, body);
export const patch = (url, body) => api("PATCH", url, body);
export const del = (url) => api("DELETE", url);
