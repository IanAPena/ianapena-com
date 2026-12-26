const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function json(data, status) {
  return Response.json(data, { status: status || 200 });
}

function normalizeEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function isValidEmail(email) {
  return email.length > 0 && email.length <= 254 && EMAIL_RE.test(email);
}

async function readPayload(request) {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return await request.json();
  }
  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const form = await request.formData();
    return {
      email: form.get("email"),
      source: form.get("source"),
    };
  }
  try {
    return await request.json();
  } catch {
    return {};
  }
}

async function ensureSubscribersTable(db) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS subscribers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        source TEXT DEFAULT 'trading',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();
}

async function handleSubscribe(request, env) {
  if (request.method !== "POST") {
    return json({ ok: false }, 405);
  }

  let payload;
  try {
    payload = await readPayload(request);
  } catch {
    return json({ ok: false }, 400);
  }

  const email = normalizeEmail(payload && payload.email);
  const source = String((payload && payload.source) || "trading").trim() || "trading";
  if (!isValidEmail(email)) {
    return json({ ok: false }, 400);
  }

  await ensureSubscribersTable(env.DB);
  await env.DB.prepare("INSERT OR IGNORE INTO subscribers (email, source) VALUES (?, ?)")
    .bind(email, source)
    .run();
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/subscribe") {
      try {
        return await handleSubscribe(request, env);
      } catch (err) {
        console.error(
          JSON.stringify({
            event: "subscribe_failed",
            message: String((err && err.message) || err),
          })
        );
        return json({ ok: false }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
