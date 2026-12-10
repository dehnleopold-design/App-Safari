import express from "express";
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { Server } from "socket.io";
import type { ClientToServer, ServerToClient } from "../shared/types.ts";
import { buildBank, RarityStore } from "./rarity.ts";
import { SoloManager } from "./solo.ts";
import { LobbyManager } from "./lobby.ts";
import { CATEGORIES } from "./questions.ts";

const PORT = Number(process.env.PORT ?? 3001);
const DB_FILE = process.env.DB_FILE ?? resolve("data/outlier.sqlite");
const isProd = process.env.NODE_ENV === "production";

const bank = buildBank();
const store = new RarityStore(bank, DB_FILE);
const solo = new SoloManager(bank, store);

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "4kb" }));

app.get("/api/meta", (_req, res) => {
  res.json({ categories: CATEGORIES, questionCount: bank.questions.length });
});

app.post("/api/solo/start", (req, res) => {
  const cats = Array.isArray(req.body?.categories) ? req.body.categories.map(String) : [];
  res.json(solo.start(cats));
});

app.post("/api/solo/:id/answer", (req, res) => {
  const result = solo.answer(req.params.id, String(req.body?.text ?? ""));
  if ("error" in result) return res.status(400).json(result);
  res.json(result);
});

app.post("/api/solo/:id/next", (req, res) => {
  const result = solo.next(req.params.id);
  if ("error" in result) return res.status(400).json(result);
  res.json(result);
});

const dist = resolve("dist");
if (isProd && existsSync(dist)) {
  app.use(express.static(dist, { maxAge: "1h", index: false }));
  app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => res.sendFile(join(dist, "index.html")));
}

const http = createServer(app);
const io = new Server<ClientToServer, ServerToClient>(http, {
  cors: isProd ? undefined : { origin: true },
});
const lobbies = new LobbyManager(io, bank, store);
io.on("connection", (socket) => lobbies.attach(socket));

http.listen(PORT, () => {
  console.log(`Outlier läuft auf http://localhost:${PORT} (${bank.questions.length} Fragen)`);
});
