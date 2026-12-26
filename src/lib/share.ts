import { MAX_PLAYERS, shares, type Player, type Session } from "./settlement";
import { validUpi } from "./upi";

export const splitPrefix = "#split=";
const limit = 8192;

function safeText(value: unknown, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length <= max &&
    !/[\p{Cc}\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(value)
  );
}

// Route each outstanding debt through the host, independently of the
// minimum-transfer plan used in the editable session.
export function collection(result: ReturnType<typeof shares>, hostId: string) {
  const host = result.rows.find((row) => row.player.id === hostId);
  if (!host || result.gap || result.total <= 0n)
    throw new Error("Check the host and upfront payments.");
  const others = result.rows.filter((row) => row !== host);
  const reimbursements = others.filter((row) => row.balance > 0n);
  const collect = others.reduce(
    (sum, row) => (row.balance < 0n ? sum - row.balance : sum),
    0n,
  );
  return { host, collect, reimbursements };
}

// The fragment is portable, not secret. Allowlist the display fields and
// payment inputs. Never serialize the session, internal IDs or other VPAs.
export function encodeSplit(session: Session, hostId: string, upi: string) {
  const index = session.players.findIndex((p) => p.id === hostId);
  const data = [
    1,
    session.date,
    session.venue.trim(),
    session.court.trim(),
    session.shuttles.trim(),
    index,
    upi.trim(),
    session.players.map((p) => [p.name.trim(), p.hours.trim(), p.paid.trim()]),
  ];
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  if (bytes.length > limit) throw new Error("Split too large");
  const encoded = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  const hash = splitPrefix + encoded;
  if (!readSplit(hash)) throw new Error("Check the session and UPI ID.");
  return hash;
}

// Treat every link as untrusted. Derive charges from validated session inputs
// instead of accepting arbitrary payment links or totals.
export function readSplit(hash: string) {
  if (!hash.startsWith(splitPrefix) || hash.length > limit) return null;
  try {
    const encoded = hash.slice(splitPrefix.length);
    if (!/^[\w-]+$/.test(encoded)) return null;
    const binary = atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));
    const json = new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(binary, (c) => c.charCodeAt(0)),
    );
    const data: unknown = JSON.parse(json);
    if (!Array.isArray(data) || data.length !== 8) return null;
    const [version, date, venue, court, shuttles, index, upi, rows] = data;
    if (
      version !== 1 ||
      !safeText(date, 10) ||
      !safeText(venue, 80) ||
      !safeText(court, 12) ||
      !safeText(shuttles, 12) ||
      !safeText(upi, 128) ||
      !validUpi(upi) ||
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > MAX_PLAYERS ||
      !Number.isInteger(index) ||
      index < 0 ||
      index >= rows.length
    )
      return null;

    const players: Player[] = rows.map((row, i) => {
      if (
        !Array.isArray(row) ||
        row.length !== 3 ||
        !safeText(row[0], 32) ||
        !safeText(row[1], 12) ||
        !safeText(row[2], 12)
      )
        throw new Error("Invalid player");
      return {
        id: String(i),
        name: row[0],
        // Older snapshots allowed a blank value for a non-playing payer.
        hours: row[1] || "0",
        paid: row[2],
        guest: false,
        upi: i === index ? upi.trim() : "",
      };
    });
    const result = shares({
      id: "shared",
      date,
      venue,
      court,
      shuttles,
      players,
    });
    return { date, venue, result, ...collection(result, String(index)) };
  } catch {
    return null;
  }
}
