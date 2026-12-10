import { io, type Socket } from "socket.io-client";
import type { ClientToServer, ServerToClient } from "../../shared/types";

let socket: Socket<ServerToClient, ClientToServer> | null = null;

export function getSocket(): Socket<ServerToClient, ClientToServer> {
  if (!socket) {
    socket = io({ transports: ["websocket", "polling"], autoConnect: true });
  }
  return socket;
}

type Ack = { ok: true; code: string } | { ok: false; error: string };

export function createLobby(name: string, playerId: string): Promise<Ack> {
  return new Promise((resolve) => {
    getSocket().timeout(8000).emit("lobby:create", { name, playerId }, (err: Error | null, res: Ack) =>
      resolve(err ? { ok: false, error: "Server nicht erreichbar." } : res),
    );
  });
}

export function joinLobby(code: string, name: string, playerId: string): Promise<Ack> {
  return new Promise((resolve) => {
    getSocket().timeout(8000).emit("lobby:join", { code, name, playerId }, (err: Error | null, res: Ack) =>
      resolve(err ? { ok: false, error: "Server nicht erreichbar." } : res),
    );
  });
}
