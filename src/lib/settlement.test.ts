import { describe, it, expect } from "vitest";
import {
  settle,
  hundredths,
  money,
  MAX_PLAYERS,
  type Session,
} from "./settlement";

function game(
  court: string,
  paid: string[],
  hours: string[] = [],
  shuttles = "0",
): Session {
  return {
    id: "x",
    venue: "Court 5",
    date: "2026-01-01",
    court,
    shuttles,
    players: paid.map((amount, i) => ({
      id: String(i),
      name: "Player " + i,
      guest: i === 1,
      upi: "",
      hours: hours[i] ?? "1",
      paid: amount,
    })),
  };
}

describe("integer currency", () => {
  it("parses decimal input and formats Indian groupings", () => {
    expect(hundredths(" 001.2 ")).toBe(120n);
    expect(hundredths(".09")).toBe(9n);
    expect(money(12345670n)).toBe("₹1,23,456.70");
    expect(money(1n)).toBe("₹0.01");
    expect(money(0n)).toBe("₹0");
  });
  it.each(["-1", "2.001", "NaN", "1e3", ".", "0x10", "1,000", "1234567890"])(
    "rejects %s",
    (value) => {
      expect(() => hundredths(value)).toThrow();
    },
  );
});

describe("allocation", () => {
  it("assigns residual paise in roster order for equal remainders", () => {
    const r = settle(game("100", ["100", "0", "0"]));
    expect(r.rows.map((x) => x.share)).toEqual([3334n, 3333n, 3333n]);
    expect(r.transfers.map((t) => t.amount)).toEqual([3333n, 3333n]);
    expect(r.transfers.every((t) => t.to.id === "0")).toBe(true);
  });
  it("includes guests, weights court by time and splits shuttles equally", () => {
    const r = settle(game("150", ["180", "0"], ["1.5", "1"], "30"));
    expect(r.rows.map((x) => x.court)).toEqual([9000n, 6000n]);
    expect(r.rows.map((x) => x.shuttles)).toEqual([1500n, 1500n]);
    expect(r.transfers[0]).toMatchObject({
      from: { guest: true },
      to: { id: "0" },
      amount: 7500n,
    });
  });
  it("allocates both costs independently, even for tiny amounts", () => {
    const r = settle(game(".01", [".02", "", ""], ["1", "2", "4"], ".01"));
    expect(r.rows.map((x) => x.share)).toEqual([1n, 0n, 1n]);
  });
  it("allows someone to pay without playing", () => {
    const r = settle(game("80", ["100", ""], ["0", "2"], "20"));
    expect(r.rows[0].share).toBe(0n);
    expect(r.transfers[0].amount).toBe(10000n);
  });
  it("rejects ambiguous names, invalid rosters and empty play time", () => {
    const s = game("10", ["10", "0"]);
    s.players[1].name = " player 0 ";
    expect(() => settle(s)).toThrow(/distinct/);
    expect(() => settle(game("10", ["10"], ["0"]))).toThrow(/hours/);
    expect(() => settle(game("0", []))).toThrow();
    expect(() => settle(game("0", Array(MAX_PLAYERS + 1).fill("")))).toThrow();
  });
});

describe("minimum transfers", () => {
  it("finds the matching 8-rupee pair that largest-first misses", () => {
    const r = settle(game("60", ["2", "3", "5", "20", "18", "12"]));
    expect(r.transfers).toHaveLength(4);
    expect(r.transfers).toContainEqual({
      from: r.rows[0].player,
      to: r.rows[4].player,
      amount: 800n,
    });
  });
  it("handles already settled, solo and free sessions", () => {
    for (const s of [
      game("2", ["1", "1"]),
      game("1", ["1"]),
      game("", ["", ""]),
    ]) {
      expect(settle(s)).toMatchObject({ gap: 0n, transfers: [] });
    }
  });
  it("reports missing and excess payments without inventing transfers", () => {
    expect(settle(game("2", ["1", ""]))).toMatchObject({
      gap: 100n,
      transfers: [],
    });
    expect(settle(game("2", ["2", ".01"]))).toMatchObject({
      gap: -1n,
      transfers: [],
    });
  });
  it("conserves each cost and clears every balance for varied rosters", () => {
    for (let size = 2; size <= 12; size++) {
      const amounts = Array.from({ length: size }, (_, i) => String(i + 1));
      const total = amounts.reduce((s, a) => s + BigInt(a), 0n);
      const s = game(
        String(total - 1n) + ".01",
        amounts,
        amounts.slice().reverse(),
        ".99",
      );
      const r = settle(s);
      expect(r.rows.reduce((n, x) => n + x.court, 0n)).toBe(r.court);
      expect(r.rows.reduce((n, x) => n + x.shuttles, 0n)).toBe(r.shuttles);
      const balances = new Map(r.rows.map((x) => [x.player, x.balance]));
      for (const t of r.transfers) {
        expect(t.amount).toBeGreaterThan(0n);
        balances.set(t.from, balances.get(t.from)! + t.amount);
        balances.set(t.to, balances.get(t.to)! - t.amount);
      }
      expect([...balances.values()].every((x) => x === 0n)).toBe(true);
    }
  });
});
