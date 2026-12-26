import { MAX_PLAYERS, type Session, type Player } from "./settlement";

export const storageKey = "courtsplit.v1";
export type Library = { current: string; sessions: Session[] };

function makeId() {
  return crypto.getRandomValues(new Uint32Array(4)).join("-");
}
export function isSample(session: Session) {
  return session.id === "demo" || session.id.startsWith("demo-");
}
function today() {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

export function newPlayer(): Player {
  return {
    id: makeId(),
    name: "",
    hours: "1",
    paid: "",
    guest: false,
    upi: "",
  };
}

export function createSession(): Session {
  return {
    id: makeId(),
    date: today(),
    venue: "",
    court: "",
    shuttles: "",
    players: [newPlayer(), newPlayer()],
  };
}

export function sample(): Library {
  const players = ["Arjun", "Priya", "Rahul", "Sneha", "Vikram", "Ananya"].map(
    (name, i) => ({
      id: String(i),
      name,
      hours: ["2", "2", "1.5", "1.5", "1", "2"][i],
      paid: ["1200", "", "300"][i] || "",
      guest: i === 5,
      upi: "",
    }),
  );
  return {
    current: "demo",
    sessions: [
      {
        id: "demo",
        date: today(),
        venue: "Smash Arena",
        court: "1200",
        shuttles: "300",
        players,
      },
    ],
  };
}

function text(value: unknown, max: number): value is string {
  return typeof value === "string" && value.length <= max;
}
function validId(id: unknown) {
  return text(id, 100) && /^[a-zA-Z0-9_-]+$/.test(id);
}
function validSession(s: Session) {
  return (
    s &&
    validId(s.id) &&
    text(s.venue, 80) &&
    text(s.court, 128) &&
    text(s.shuttles, 128) &&
    text(s.date, 16) &&
    Array.isArray(s.players) &&
    s.players.length > 0 &&
    s.players.length <= MAX_PLAYERS &&
    s.players.every(
      (p) =>
        p &&
        validId(p.id) &&
        typeof p.guest === "boolean" &&
        text(p.name, 32) &&
        text(p.hours, 128) &&
        text(p.paid, 128) &&
        text(p.upi, 128),
    ) &&
    new Set(s.players.map((p) => p.id)).size === s.players.length
  );
}

export function parseLibrary(raw: string | null): Library {
  if (raw === null) return sample();
  const data: Library = JSON.parse(raw);
  if (
    !Array.isArray(data?.sessions) ||
    !data.sessions.every(validSession) ||
    !data.sessions.some((s) => s.id === data.current) ||
    new Set(data.sessions.map((s) => s.id)).size !== data.sessions.length
  )
    throw new Error("Invalid saved sessions");
  return data;
}

export class StorageConflict extends Error {}

export function save(data: Library, expected: string | null) {
  if (localStorage.getItem(storageKey) !== expected)
    throw new StorageConflict();
  const raw = JSON.stringify(data);
  localStorage.setItem(storageKey, raw);
  return raw;
}
