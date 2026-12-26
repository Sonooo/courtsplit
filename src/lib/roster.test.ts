import { describe, expect, it } from "vitest";
import { mergeRoster, previewRoster, selectionError } from "./roster";
import { MAX_PLAYERS, settle } from "./settlement";
import { createSession, newPlayer } from "./storage";

describe("Playo roster preview", () => {
  it("handles a host label, lists, commas and names in multiple scripts", () => {
    const text =
      "Players:\r\nHosted by Riya Shah\nHost\n1. 李  明\n• नेहा पाटील, Arun (Co-host); O’Neil";
    expect(previewRoster(text, []).entries.map((e) => e.name)).toEqual([
      "Riya Shah",
      "李 明",
      "नेहा पाटील",
      "Arun",
      "O’Neil",
    ]);
  });
  it("identifies repeats and existing players with different whitespace, case and accents in decomposed form", () => {
    const { entries } = previewRoster(
      " Akhil K , AKHIL   K\nRe\u0301mi\nRémi",
      [{ ...newPlayer(), name: " akhil   k " }],
    );
    expect(entries.map((e) => e.status)).toEqual([
      "existing",
      "duplicate",
      "new",
      "duplicate",
    ]);
  });
  it("rejects invite links, addresses, numbers and overly long names", () => {
    const { entries } = previewRoster(
      "https://go.playo.app/PLAYOO/example\n1234\na@bank\n" + "a".repeat(33),
      [],
    );
    expect(entries.map((e) => e.status)).toEqual(Array(4).fill("invalid"));
  });
  it("does not invent names from empty lists", () => {
    expect(previewRoster("Host\nParticipants:\n,\t", []).entries).toEqual([]);
  });
});

describe("confirmed roster", () => {
  it("fills a fresh session without leftover placeholder players", () => {
    const s = createSession();
    const players = mergeRoster(s.players, ["Riya", "Neha"], "1.5");
    expect(players).toHaveLength(2);
    expect(players[0].id).not.toBe(players[1].id);
    expect(players.map((p) => p.hours)).toEqual(["1.5", "1.5"]);
    expect(s.players[0].name).toBe("");
  });
  it("preserves payments, guest status, player identity and hours even when names are omitted", () => {
    const payer = {
      ...newPlayer(),
      name: "Riya",
      paid: "90",
      guest: true,
      upi: "riya@bank",
      hours: "2",
    };
    const { missing } = previewRoster("Neha", [payer]);
    expect(missing).toEqual([payer]);
    const players = mergeRoster([payer], ["Neha"], "1");
    expect(players[0]).toEqual(payer);
    expect(
      settle({ ...createSession(), players, court: "90" }).transfers[0],
    ).toMatchObject({ amount: 3000n, to: payer });
    expect(
      previewRoster("Neha,Riya", players).entries.every(
        (e) => e.status === "existing",
      ),
    ).toBe(true);
  });
  it("does not discard an unnamed player with data", () => {
    const blank = { ...newPlayer(), paid: "125" };
    expect(mergeRoster([newPlayer(), blank], ["Dev"], "1")[0]).toEqual(blank);
  });
  it("enforces capacity without truncating a list", () => {
    const names = Array.from({ length: MAX_PLAYERS }, (_, i) => "Player " + i);
    expect(mergeRoster([], names, "1")).toHaveLength(MAX_PLAYERS);
    expect(() => mergeRoster([], names.concat("Extra"), "1")).toThrow();
  });
  it("prevents empty and duplicate additions", () => {
    expect(() => mergeRoster([], [], "1")).toThrow();
    expect(() => mergeRoster([], ["R", "r"], "1")).toThrow();
    expect(() =>
      mergeRoster([{ ...newPlayer(), name: "J" }], ["j"], "1"),
    ).toThrow();
  });
  it.each(["", "-1", "0", "0.001", "NaN"])(
    "rejects invalid hours %s",
    (hours) => {
      expect(selectionError(1, 1, hours)).not.toBe("");
      expect(() => mergeRoster([], ["Dev"], hours)).toThrow();
    },
  );
});
