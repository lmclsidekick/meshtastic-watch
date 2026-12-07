// Who may use the page and its WebSocket.
//
// - By default the server listens on this computer only (127.0.0.1), and only answers requests addressed to
//   localhost / 127.0.0.1 / [::1]. The Host check stops "DNS rebinding", where a web page on another site points its
//   own domain at 127.0.0.1 to get around the browser's same-origin rules.
// - A WebSocket must come from this page (its Origin matches the Host), so another site open in the same browser
//   can't connect to ws://localhost and send messages through the radio. Clients that aren't browsers send no
//   Origin and are allowed.
// - With an access token (ACCESS_TOKEN) everything also needs a login: a cookie set by /login, or an
//   "Authorization: Bearer <token>" header for scripts. The token can then be used from other devices too.
import { createHmac, createHash, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";
import express from "express";

export const COOKIE = "mw_session";
export const MIN_TOKEN_LENGTH = 8;
/** Failed logins allowed per address before it has to wait. */
export const LOGIN_LIMIT = { attempts: 5, windowMs: 15 * 60_000 };
const COOKIE_MAX_AGE_S = 30 * 86_400;

export interface AccessOptions {
  /** Address the server listens on, e.g. "127.0.0.1" (this computer only) or "0.0.0.0" (the network). */
  bind: string;
  /**
   * This computer only, even though the server listens on every address: in a container, whose port is published on
   * 127.0.0.1 only. Requests must name localhost even with a token, and every page may change the radio's settings
   * (inside a container no connection comes from 127.0.0.1, and nothing but this computer can reach it).
   */
  thisPcOnly?: boolean;
  /** Required to use the page when set. */
  token?: string;
  now?: () => number;
}

const LOOPBACK_NAMES = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
export const isLoopback = (address: string) => LOOPBACK_NAMES.has(address.toLowerCase()) || /^127\./.test(address);
/** A connection from this computer (its socket's remote address; IPv4 may come as "::ffff:127.0.0.1"). */
export const fromThisPc = (remoteAddress: string | undefined) => !!remoteAddress && isLoopback(remoteAddress.replace(/^::ffff:/i, ""));

/** "Localhost:3000" -> "localhost", "[::1]:3000" -> "[::1]". */
export function hostName(hostHeader: string | undefined) {
  const h = (hostHeader ?? "").trim().toLowerCase();
  if (h.startsWith("[")) return h.slice(0, h.indexOf("]") + 1);
  return h.split(":")[0];
}

/** Same length, constant time: compare digests rather than the strings themselves. */
function sameSecret(a: string, b: string) {
  const d = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(d(a), d(b));
}

/** The cookie value for a token: proves the login without containing the token itself. Changes when the token does. */
export const sessionValue = (token: string) => createHmac("sha256", token).update("meshtastic-watch session").digest("hex");

function cookies(req: IncomingMessage) {
  const out: Record<string, string> = {};
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

export function createAccess(o: AccessOptions) {
  const now = o.now ?? (() => Date.now());
  const localOnly = !!o.thisPcOnly || isLoopback(o.bind);
  const failures = new Map<string, { count: number; since: number }>();

  /** Requests to a this-computer-only server must name it as localhost (see DNS rebinding above). */
  const hostAllowed = (req: IncomingMessage) =>
    o.thisPcOnly ? isLoopback(hostName(req.headers.host)) : !localOnly || !!o.token || isLoopback(hostName(req.headers.host));

  const signedIn = (req: IncomingMessage) => {
    if (!o.token) return true;
    const auth = req.headers.authorization;
    if (auth?.startsWith("Bearer ") && sameSecret(auth.slice(7).trim(), o.token)) return true;
    const c = cookies(req)[COOKIE];
    return !!c && sameSecret(c, sessionValue(o.token));
  };

  /** For the WebSocket upgrade: same checks, plus the connection must come from this page (or not from a browser). */
  function allowUpgrade(req: IncomingMessage): { ok: true } | { ok: false; code: number; reason: string } {
    if (!hostAllowed(req)) return { ok: false, code: 403, reason: "Host not allowed" };
    const origin = req.headers.origin;
    if (origin) {
      let originHost = "";
      try { originHost = new URL(origin).host.toLowerCase(); } catch { /* not a URL */ }
      if (originHost !== (req.headers.host ?? "").toLowerCase()) return { ok: false, code: 403, reason: "Connection from another site" };
    }
    if (!signedIn(req)) return { ok: false, code: 401, reason: "Sign in first" };
    return { ok: true };
  }

  const clientKey = (req: express.Request) => req.socket.remoteAddress ?? "?";
  function tooManyFailures(key: string) {
    const f = failures.get(key);
    if (!f) return false;
    if (now() - f.since > LOGIN_LIMIT.windowMs) { failures.delete(key); return false; }
    return f.count >= LOGIN_LIMIT.attempts;
  }
  function noteFailure(key: string) {
    const f = failures.get(key);
    if (!f || now() - f.since > LOGIN_LIMIT.windowMs) failures.set(key, { count: 1, since: now() });
    else f.count++;
  }

  /** Mount before everything else. */
  function install(app: express.Express) {
    app.use((req, res, next) => {
      if (hostAllowed(req)) return next();
      res.status(403).type("text").send(
        `This server only answers requests for localhost.\nOpen http://localhost:${req.socket.localPort} instead, ` +
        (o.thisPcOnly
          ? `or set THIS_PC_ONLY=0 and ACCESS_TOKEN to use it from other devices (see "Docker" in the README).`
          : `or start it with BIND_ADDRESS and ACCESS_TOKEN to use it from other devices (see the README).`));
    });
    if (!o.token) return;

    app.get("/login", (req, res) => res.type("html").send(loginPage()));
    app.post("/login", express.urlencoded({ extended: false, limit: "2kb" }), (req, res) => {
      const key = clientKey(req);
      if (tooManyFailures(key)) {
        return res.status(429).type("html").send(loginPage("Too many wrong tries. Wait 15 minutes and try again."));
      }
      const given = typeof req.body?.token === "string" ? req.body.token : "";
      if (!sameSecret(given, o.token!)) {
        noteFailure(key);
        return res.status(401).type("html").send(loginPage("That access token is not right."));
      }
      failures.delete(key);
      res.setHeader("Set-Cookie", `${COOKIE}=${sessionValue(o.token!)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${COOKIE_MAX_AGE_S}`);
      res.redirect(303, "/");
    });
    app.get("/logout", (_req, res) => {
      res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
      res.redirect(303, "/login");
    });
    app.use((req, res, next) => {
      if (signedIn(req)) return next();
      if (req.path.startsWith("/api/")) return res.status(401).json({ error: "Sign in first" });
      res.redirect(303, "/login");
    });
  }

  return { install, allowUpgrade, signedIn, hostAllowed, localOnly };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function loginPage(error = "") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in · Meshtastic Watch</title>
<style>
 body{margin:0;min-height:100vh;display:grid;place-items:center;background:#10151c;color:#e6edf3;font:15px system-ui,sans-serif}
 form{background:#18202b;padding:24px;border-radius:10px;width:min(320px,calc(100vw - 32px));display:grid;gap:12px}
 h1{margin:0;font-size:18px} p{margin:0;color:#8b98a8;font-size:13px} .err{color:#ff8080}
 input{background:#10151c;color:#e6edf3;border:1px solid #2b3848;border-radius:6px;padding:9px;font:inherit}
 button{background:#3ddc97;color:#0b1016;border:0;border-radius:6px;padding:9px;font-weight:600;cursor:pointer}
</style></head><body>
<form method="post" action="/login">
 <h1>Meshtastic Watch</h1>
 <p>This server needs its access token (ACCESS_TOKEN).</p>
 ${error ? `<p class="err" role="alert">${esc(error)}</p>` : ""}
 <input type="password" name="token" aria-label="Access token" placeholder="Access token" autocomplete="current-password" autofocus required>
 <button>Sign in</button>
</form></body></html>`;
}
