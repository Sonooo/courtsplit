import {
  decimal,
  money,
  type Result,
  type Session,
  type Transfer,
} from "./settlement";

export function validUpi(id: string) {
  const value = id.trim();
  return (
    value.length <= 128 &&
    !value.includes("..") &&
    /^[a-z0-9](?:[a-z0-9._-]*[a-z0-9])?@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(
      value,
    )
  );
}

export function paymentLink({ to, amount }: Transfer) {
  if (!validUpi(to.upi) || !to.name.trim() || amount <= 0n) {
    throw new Error("Invalid payment details");
  }
  const params = {
    pa: to.upi.trim(),
    pn: to.name.trim(),
    am: decimal(amount),
    cu: "INR",
    tn: "CourtSplit badminton",
  };
  return (
    "upi://pay?" +
    Object.entries(params)
      .map(([k, v]) => k + "=" + encodeURIComponent(v))
      .join("&")
  );
}

export function summary(session: Session, result: Result) {
  if (result.gap) throw new Error("Payments do not match expenses");
  return [
    "*🏸 CourtSplit • Badminton*",
    [session.venue.trim(), session.date].filter(Boolean).join(" • "),
    `Court ${money(result.court)} + Shuttles ${money(result.shuttles)} = *${money(result.total)}*`,
    "",
    "*Player shares*",
    ...result.rows.map(
      ({ player: p, share, paid }) =>
        `${p.name.trim()}${p.guest ? " (guest)" : ""} · ${p.hours || 0}h · ${money(share)} (paid ${money(paid)})`,
    ),
    "",
    "*Who pays whom*",
    ...result.transfers.map(
      ({ from, to, amount }) =>
        `${from.name.trim()} → ${to.name.trim()}: ${money(amount)}`,
    ),
    ...(result.transfers.length ? [] : ["All settled!"]),
  ].join("\n");
}
