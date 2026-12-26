import { describe, it, expect } from "vitest";
import { paymentLink, summary, validUpi } from "./upi";
import { settle, type Session } from "./settlement";

const session: Session = {
  id: "a",
  venue: "Arena",
  date: "2026-09-20",
  court: "20.10",
  shuttles: "2",
  players: [
    {
      id: "a",
      name: "A & B #1",
      hours: "1",
      guest: false,
      paid: "22.10",
      upi: " a.b@bank ",
    },
    { id: "b", name: "Dev", hours: "1", guest: true, paid: "", upi: "" },
  ],
};
const result = settle(session);

describe("UPI", () => {
  it("encodes the creditor, name, amount and currency", () => {
    const url = paymentLink(result.transfers[0]);
    expect(url).toMatch(/^upi:\/\/pay\?/);
    expect(url).toContain("A%20%26%20B%20%231");
    expect(Object.fromEntries(new URL(url).searchParams)).toMatchObject({
      pa: "a.b@bank",
      pn: "A & B #1",
      am: "11.05",
      cu: "INR",
    });
  });
  it("preserves trailing zeros and refuses invalid transfers", () => {
    const t = result.transfers[0];
    expect(paymentLink({ ...t, amount: 100n })).toContain("am=1.00");
    expect(() => paymentLink({ ...t, amount: 0n })).toThrow();
    expect(() => paymentLink({ ...t, to: t.from })).toThrow();
  });
  it.each(["", "me", "@upi", "a@", "me@ok&am=5", "a b@upi", "a@b@c"])(
    "rejects %s",
    (id) => {
      expect(validUpi(id)).toBe(false);
    },
  );
});

describe("WhatsApp", () => {
  it("includes exact shares and directions without exposing addresses", () => {
    const text = summary(session, result);
    expect(text).toContain("Arena • 2026-09-20");
    expect(text).toContain("₹22.10");
    expect(text).toContain("Dev (guest)");
    expect(text).toContain("Dev → A & B #1: ₹11.05");
    expect(text).not.toContain("@bank");
  });
  it("distinguishes even and incomplete payments", () => {
    const even = {
      ...session,
      players: session.players.map((p) => ({ ...p, paid: "11.05" })),
    };
    expect(summary(even, settle(even))).toContain("All settled!");
    expect(() =>
      summary(session, settle({ ...session, court: "30" })),
    ).toThrow();
  });
});
