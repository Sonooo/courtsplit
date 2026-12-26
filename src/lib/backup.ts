import {
  createSession,
  isSample,
  newPlayer,
  type Library,
  parseLibrary,
} from "./storage";
import type { Session } from "./settlement";

const format = "courtsplit-backup-v1";

function portable(s: Session) {
  return {
    date: s.date,
    venue: s.venue,
    court: s.court,
    shuttles: s.shuttles,
    players: s.players.map(({ name, hours, paid, guest }) => ({
      name,
      hours,
      paid,
      guest,
    })),
  };
}

export function exportBackup(library: Library) {
  return JSON.stringify(
    {
      format,
      sessions: library.sessions.map((s) => ({
        ...portable(s),
        sample: isSample(s),
      })),
    },
    null,
    2,
  );
}

// Only restore allowlisted fields. Never import a payment destination.
export function restoreBackup(library: Library, raw: string) {
  const input = JSON.parse(raw);
  if (
    input?.format !== format ||
    !Array.isArray(input.sessions) ||
    !input.sessions.length
  )
    throw new Error("Invalid backup");
  const copies: Session[] = input.sessions.map(
    (s: Session & { sample?: boolean }) => {
      const data = portable(s);
      const session = createSession();
      return {
        ...session,
        id: s.sample === true ? "demo-" + session.id : session.id,
        ...data,
        players: data.players.map((p) => ({ ...newPlayer(), ...p })),
      };
    },
  );
  parseLibrary(JSON.stringify({ current: copies[0].id, sessions: copies }));
  // Count identical sessions so two genuinely separate games survive a round trip.
  const existing = new Map<string, number>();
  for (const session of library.sessions) {
    const key = JSON.stringify([isSample(session), portable(session)]);
    existing.set(key, (existing.get(key) ?? 0) + 1);
  }
  const added = copies.filter((s) => {
    const key = JSON.stringify([isSample(s), portable(s)]);
    const count = existing.get(key) ?? 0;
    if (!count) return true;
    existing.set(key, count - 1);
    return false;
  });
  return {
    current: added[0]?.id ?? library.current,
    sessions: [...added, ...library.sessions],
  };
}

export function repeatSession(session: Session): Session {
  return {
    ...createSession(),
    venue: session.venue,
    players: session.players.map(({ name, hours, guest }) => ({
      ...newPlayer(),
      name,
      hours,
      guest,
    })),
  };
}
