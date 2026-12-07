/**
 * AURELIA DRIFT — make.fun entrypoint (Node 22, no dependencies).
 *
 * Serves the static game in ./game over HTTP so it can be opened in a
 * desktop browser and played fully offline (the game itself makes no
 * network requests at all).
 *
 * Harness contract (program/v1): bind a port of our own (never 8080),
 * POST {"port": n} to $MAKEFUN_ENV_URL/register as soon as we listen,
 * answer GET /healthz with 200, and long-poll GET $MAKEFUN_ENV_URL/done.
 * With no $MAKEFUN_ENV_URL set (local play) it simply serves the game
 * and logs the URL.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { join, dirname, extname, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = join(ROOT, "game");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/healthz") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, game: "aurelia-drift" }));
    return;
  }
  // Serve ./game (index.html at /). Nothing outside it is exposed.
  let rel = url.pathname === "/" ? "index.html" : url.pathname.replace(/^\/+/, "");
  const file = normalize(join(GAME_DIR, rel));
  if (!file.startsWith(GAME_DIR)) {
    res.writeHead(403); res.end("forbidden");
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404); res.end("not found");
  }
}

function pickPort(): number {
  const env = Number(process.env.PORT);
  if (Number.isInteger(env) && env > 0 && env < 65536 && env !== 8080) return env;
  // Deterministic-ish fallback in the ephemeral range, never 8080.
  return 3000 + Math.floor(Math.random() * 4000) + 1000;
}

async function register(port: number): Promise<void> {
  const base = process.env.MAKEFUN_ENV_URL;
  if (!base) return;
  const res = await fetch(base.replace(/\/$/, "") + "/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ port }),
  });
  if (!res.ok) throw new Error(`register failed: ${res.status}`);
}

async function waitDone(): Promise<void> {
  const base = process.env.MAKEFUN_ENV_URL;
  if (!base) return;
  // Long-poll the harness "done" endpoint until it answers or errors.
  while (true) {
    try {
      const res = await fetch(base.replace(/\/$/, "") + "/done");
      if (res.ok) return;
    } catch {
      return; // harness gone: exit cleanly
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const port = pickPort();
const server = createServer((req, res) => {
  void handle(req, res);
});
server.listen(port, "0.0.0.0", () => {
  console.log(`AURELIA DRIFT serving ./game at http://127.0.0.1:${port}/`);
  if (!process.env.MAKEFUN_ENV_URL) return; // local play: just keep serving
  void register(port)
    .then(() => console.log("registered with harness"))
    .catch((e: unknown) => console.error("harness register failed:", e));
  void waitDone().then(() => {
    console.log("harness signalled done; shutting down");
    server.close(() => process.exit(0));
  });
});
