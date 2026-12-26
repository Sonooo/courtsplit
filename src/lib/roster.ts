import { hundredths, MAX_PLAYERS, type Player } from "./settlement";
import { newPlayer } from "./storage";

function clean(value: string) {
  return value.normalize("NFC").trim().replace(/\s+/gu, " ");
}

function key(name: string) {
  return clean(name).toLowerCase();
}

// Drop only untouched placeholders. An unnamed payer still has real data.
function keep(player: Player) {
  return Boolean(
    player.name.trim() ||
    player.paid ||
    player.guest ||
    player.upi ||
    player.hours !== "1",
  );
}

export function previewRoster(text: string, players: Player[]) {
  const retained = players.filter(keep);
  const existing = new Set(retained.map((p) => key(p.name)));
  const seen = new Set<string>();
  const entries: {
    name: string;
    status: "new" | "existing" | "duplicate" | "invalid";
  }[] = [];
  for (const item of text.split(/[\n\r,;\t]+/)) {
    const name = clean(item)
      .replace(/^(?:[-*•–]+|\d+[.)])\s*/u, "")
      .replace(/^(?:hosted by\s+|(?:co-)?host\s*:\s*)/i, "")
      .replace(/\s+(?:\((?:co-)?host\)|[-–•]\s*(?:co-)?host)$/i, "")
      .trim();
    if (
      !name ||
      /^(?:(?:co-)?host|players|participants|joined players):?$/i.test(name)
    )
      continue;
    const id = key(name);
    if (
      name.length > 32 ||
      !/\p{L}/u.test(name) ||
      /(?:https?:|www\.|playo\.(?:app|co)\b|[@/:<>]|\d{7})/i.test(name)
    ) {
      entries.push({ name, status: "invalid" });
      continue;
    }
    entries.push({
      name,
      status: seen.has(id)
        ? "duplicate"
        : existing.has(id)
          ? "existing"
          : "new",
    });
    seen.add(id);
  }
  return {
    entries,
    retained,
    missing: retained.filter((p) => p.name.trim() && !seen.has(key(p.name))),
    available: MAX_PLAYERS - retained.length,
  };
}

export function selectionError(
  count: number,
  available: number,
  hours: string,
) {
  if (count > available)
    return `Only ${available} more ${available === 1 ? "player fits" : "players fit"}. Uncheck names or remove players first.`;
  try {
    if (hundredths(hours) > 0n) return "";
  } catch {
    // Use the same message for incomplete and invalid decimal input.
  }
  return "Enter positive hours with at most two decimal places.";
}

export function mergeRoster(players: Player[], names: string[], hours: string) {
  const { entries, retained, available } = previewRoster(
    names.join("\n"),
    players,
  );
  if (
    !names.length ||
    entries.length !== names.length ||
    entries.some((e) => e.status !== "new") ||
    selectionError(names.length, available, hours)
  ) {
    throw new Error("Review the selected names and hours before importing.");
  }
  return [
    ...retained,
    ...entries.map(({ name }) => ({
      ...newPlayer(),
      name,
      hours: hours.trim(),
    })),
  ];
}
