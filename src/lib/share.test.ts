import { describe, expect, it } from "vitest";
import { collection, encodeSplit, readSplit, splitPrefix } from "./share";
import { settle, type Session } from "./settlement";
import { paymentLink } from "./upi";

function game(): Session {
  return {
    id: "private-id",
    date: "2026-12-27",
    venue: "Arena 🏸",
    court: "100",
    shuttles: "0",
    players: ["आशा", "Diya", "Dev"].map((name, i) => ({
      id: "internal-" + i,
      name,
      hours: "1",
      paid: i === 0 ? "100" : "",
      guest: false,
      upi: "private" + i + "@bank",
    })),
  };
}
function shared(gameData = game()) {
  return readSplit(encodeSplit(gameData, "internal-0", "host@bank"))!;
}

describe("shared payment snapshot", () => {
  it("preserves international text and allocates residual paise in the original order", () => {
    const s = shared();
    expect(s.venue).toBe("Arena 🏸");
    expect(s.host.player.name).toBe("आशा");
    expect(s.result.rows.map((r) => r.share)).toEqual([3334n, 3333n, 3333n]);
    expect(s.collect).toBe(6666n);
    expect(s.reimbursements).toHaveLength(0);
  });
  it("does not include other UPI IDs or internal keys", () => {
    const hash = encodeSplit(game(), "internal-0", "host@bank");
    expect(hash).toMatch(/^#split=[\w-]+$/);
    const bytes = atob(
      hash.slice(splitPrefix.length).replaceAll("-", "+").replaceAll("_", "/"),
    );
    expect(bytes).not.toContain("private");
    expect(bytes).not.toContain("internal-");
    expect(shared().result.rows.map((r) => r.player.upi)).toEqual([
      "host@bank",
      "",
      "",
    ]);
  });
  it("collects only the remaining amount from a partial payer", () => {
    const data = game();
    data.players[0].paid = "90.01";
    data.players[1].paid = "9.99";
    const s = shared(data);
    const r = s.result.rows[1];
    const url = new URL(
      paymentLink({ from: r.player, to: s.host.player, amount: -r.balance }),
    );
    expect(url.searchParams.get("pa")).toBe("host@bank");
    expect(url.searchParams.get("am")).toBe("23.34");
    expect(s.collect).toBe(5667n);
  });
  it("identifies additional creditors and accounts for a host who owes", () => {
    const data = game();
    data.players[1].paid = "40";
    data.players[0].paid = "60";
    const s = shared(data);
    expect(s.collect).toBe(3333n);
    expect(s.reimbursements.map((r) => r.balance)).toEqual([667n]);
    expect(s.collect - 667n).toEqual(s.host.balance);
    const plan = collection(settle(data), "internal-2");
    expect(plan.collect).toBe(0n);
    expect(plan.reimbursements.reduce((sum, r) => sum + r.balance, 0n)).toBe(
      -plan.host.balance,
    );
  });
  it("does not collect from fully settled players", () => {
    const data = game();
    data.players.forEach((p, i) => (p.paid = i === 0 ? "33.34" : "33.33"));
    expect(shared(data).collect).toBe(0n);
  });
  it("requires a known host, valid address and balanced expenses", () => {
    expect(() => encodeSplit(game(), "missing", "a@bank")).toThrow();
    expect(() => encodeSplit(game(), "internal-0", "a@bank&am=1")).toThrow();
    expect(() => shared({ ...game(), court: "99" })).toThrow();
  });
  it("rejects malformed, unsupported, excessive and misleading data", () => {
    for (const hash of [
      "#split=",
      "#split=bad!",
      "#split=QQ",
      "#split=" + "x".repeat(8200),
      "#results",
    ]) {
      expect(readSplit(hash)).toBeNull();
    }
    const data = game();
    data.players[1].name = "Diya\u202e";
    expect(() => shared(data)).toThrow();
    const valid = [1, "", "", "5", "", 0, "a@bank", [["A", "1", "5"]]];
    for (const [index, value] of [
      [0, 2],
      [4, -9],
      [5, 3],
      [6, "foo"],
      [7, Array(19).fill(["A", "1", "5"])],
      [7, [["A", false, "5"]]],
    ] as const) {
      const bad = [...valid];
      bad[index] = value as (typeof bad)[number];
      const hash = splitPrefix + btoa(JSON.stringify(bad)).replace(/=+$/, "");
      expect(readSplit(hash)).toBeNull();
    }
  });
});

it("opens older snapshots with a blank duration for the non-playing host", () => {
  const data = [
    1,
    "2026-12-27",
    "Arena",
    "20",
    "",
    0,
    "test@bank",
    [
      ["A", "", "20"],
      ["B", "1", ""],
    ],
  ];
  const hash =
    splitPrefix +
    btoa(JSON.stringify(data))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "");
  expect(readSplit(hash)?.collect).toBe(2000n);
});

it("rejects impossible dates even when the link is well formed", () => {
  expect(() => shared({ ...game(), date: "2026-02-31" })).toThrow();
});
