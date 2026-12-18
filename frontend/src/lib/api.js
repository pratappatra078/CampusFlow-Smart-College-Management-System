const API_BASE = import.meta.env.VITE_API_URL || "";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiFetch(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const maxAttempts = method === "GET" ? 3 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const token = localStorage.getItem("campusflow_token");
    const headers = new Headers(options.headers);
    if (!headers.has("Content-Type") && options.body) {
      headers.set("Content-Type", "application/json");
    }
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });

    if ((res.status === 429 || res.status === 503) && attempt < maxAttempts) {
      const retryAfter = Number(res.headers.get("Retry-After") || "1");
      const delayMs = Math.min(3000, Math.max(300, retryAfter * 1000)) + attempt * 200;
      await wait(delayMs);
      continue;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  throw new Error("Request failed after retries");
}
