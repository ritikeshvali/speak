/* HTTP client for the scoring API. Adds the sign-in token, turns errors into Error(message). */

export class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function createApi({base, getToken = () => null, onUnauthorized = () => {}}) {
  const root = (base || "").replace(/\/$/, "");

  async function request(path, opts = {}) {
    if (!root) throw new ApiError(0, "No API configured in js/config.js");
    const headers = {...(opts.headers || {})};
    const token = await getToken();
    if (token) headers.Authorization = "Bearer " + token;
    let r;
    try {
      r = await fetch(root + path, {...opts, headers});
    } catch (e) {
      throw new ApiError(0, "Can't reach the scorer. Check your connection.");
    }
    if (r.status === 401) onUnauthorized();
    if (!r.ok) {
      let msg = `Request failed (${r.status})`;
      try { msg = (await r.json()).detail || msg; } catch (e) {}
      throw new ApiError(r.status, msg);
    }
    return r.json();
  }

  return {
    get: path => request(path),
    postForm: (path, form) => request(path, {method: "POST", body: form}),
  };
}
