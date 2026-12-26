import { MAX_PLAYERS, type Session, type Player } from "./settlement";

const key = "courtsplit.v1";
export type Library = { current: string; sessions: Session[] };

function makeId() {
  return crypto.getRandomValues(new Uint32Array(4)).join("-");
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

function validSession(s: Session) {
  return (
    s &&
    [s.id, s.venue, s.court, s.shuttles, s.date].every(
      (v) => typeof v === "string",
    ) &&
    Array.isArray(s.players) &&
    s.players.length > 0 &&
    s.players.length <= MAX_PLAYERS &&
    s.players.every(
      (p) =>
        p &&
        typeof p.guest === "boolean" &&
        [p.id, p.name, p.hours, p.paid, p.upi].every(
          (v) => typeof v === "string",
        ),
    ) &&
    new Set(s.players.map((p) => p.id)).size === s.players.length
  );
}

export function load(): Library {
  const data = localStorage.getItem(key);
  if (!data) return sample();
  const library: Library = JSON.parse(data);
  if (
    !Array.isArray(library?.sessions) ||
    !library.sessions.every(validSession) ||
    !library.sessions.some((s) => s.id === library.current) ||
    new Set(library.sessions.map((s) => s.id)).size !== library.sessions.length
  ) {
    throw new Error("Invalid saved data");
  }
  return library;
}

export function save(data: Library) {
  localStorage.setItem(key, JSON.stringify(data));
}
