import { describe, it, expect, vi, afterEach } from "vitest";
import {
  createSession,
  sample,
  save,
  parseLibrary,
  StorageConflict,
} from "./storage";
import { exportBackup, restoreBackup, repeatSession } from "./backup";
import { settle } from "./settlement";

afterEach(() => vi.unstubAllGlobals());
describe("history and recovery", () => {
  it("reads the existing v1 format and only starts a sample for missing data", () => {
    const data = sample();
    expect(parseLibrary(null).current).toBe("demo");
    expect(parseLibrary(JSON.stringify(data))).toEqual(data);
    expect(() => parseLibrary("")).toThrow();
    expect(() => parseLibrary('{"sessions":[]}')).toThrow();
  });
  it("rejects repeated IDs and invalid fields", () => {
    const data = sample();
    const session = data.sessions[0];
    session.players[1].id = session.players[0].id;
    expect(() => parseLibrary(JSON.stringify(data))).toThrow();
    expect(() =>
      parseLibrary(
        JSON.stringify({
          ...data,
          sessions: [{ ...createSession(), id: "demo", date: 4 }],
        }),
      ),
    ).toThrow();
  });
  it("prevents a stale writer from replacing newer data", () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: () => "other tab", setItem });
    expect(() => save(sample(), null)).toThrow(StorageConflict);
    expect(setItem).not.toHaveBeenCalled();
  });
  it("keeps backup copies independent and strips payment addresses", () => {
    const original = sample();
    const s = original.sessions[0];
    s.venue = "Court 1";
    s.players[0].upi = "private@bank";
    const file = exportBackup(original);
    expect(file).not.toContain("@bank");
    const result = restoreBackup(sample(), file);
    const copy = result.sessions[0];
    expect(copy.venue).toBe("Court 1");
    expect(copy.players[0].id).not.toBe(s.players[0].id);
    expect(copy.players[0].upi).toBe("");
    expect(settle(copy).rows.map((r) => r.balance)).toEqual(
      settle(s).rows.map((r) => r.balance),
    );
    expect(restoreBackup(result, file).sessions).toEqual(result.sessions);
  });
  it("never imports recipient IDs even when a file supplies them", () => {
    const data = JSON.parse(exportBackup(sample()));
    data.sessions[0].players[0].upi = "bad@bank";
    data.sessions[0].venue = "Another venue";
    const copy = restoreBackup(sample(), JSON.stringify(data));
    expect(copy.sessions[0].players[0].upi).toBe("");
  });
  it("rejects broken imports without changing the original", () => {
    const original = sample();
    const data = JSON.parse(exportBackup(original));
    data.sessions[0].players[0].paid = 5;
    expect(() => restoreBackup(original, JSON.stringify(data))).toThrow();
    expect(() => restoreBackup(original, "{}")).toThrow();
    expect(original.sessions).toHaveLength(1);
  });
  it("repeats a game without any old money or addresses", () => {
    const game = sample().sessions[0];
    game.players[1].upi = "old@bank";
    const next = repeatSession(game);
    expect(next.id).not.toBe(game.id);
    expect(next.venue).toBe(game.venue);
    expect(next.players.map((p) => p.name)).toEqual(
      game.players.map((p) => p.name),
    );
    expect(next.players.every((p) => !p.upi && !p.paid)).toBe(true);
    expect(settle(next).total).toBe(0n);
  });
});
describe("real-world session inputs", () => {
  it("distinguishes an explicit non-player from an unfinished hours field", () => {
    const s = sample().sessions[0];
    s.players[0].hours = "";
    expect(() => settle(s)).toThrow(/Arjun/);
    s.players[0].hours = "0";
    expect(settle(s).rows[0].share).toBe(0n);
  });
  it("rejects duplicate names with case or spacing changes", () => {
    const s = sample().sessions[0];
    s.players[0].name = "Andy  Singh";
    s.players[1].name = "andy singh";
    expect(() => settle(s)).toThrow(/distinct/);
  });
  it("supports 18 players with one payer", () => {
    const s = sample().sessions[0];
    s.players = Array.from({ length: 18 }, (_, i) => ({
      ...s.players[0],
      name: "Guest " + i,
      id: String(i),
      paid: i ? "" : "1500",
    }));
    const r = settle(s);
    expect(r.transfers).toHaveLength(17);
    expect(r.transfers.reduce((total, t) => total + t.amount, 0n)).toBe(
      r.rows[0].balance,
    );
  });
});
it("preserves sample status when restoring to another device", () => {
  const data = sample();
  data.sessions[0].venue = "Practice";
  const result = restoreBackup(sample(), exportBackup(data));
  expect(result.sessions[0].id).toMatch(/^demo-/);
});
