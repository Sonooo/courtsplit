export const MAX_PLAYERS = 18;

export type Player = {
  id: string;
  name: string;
  guest: boolean;
  upi: string;
  hours: string;
  paid: string;
};

export type Session = {
  id: string;
  date: string;
  venue: string;
  court: string;
  shuttles: string;
  players: Player[];
};

// Convert decimal form text to hundredths without passing through Number.
export function hundredths(text: string): bigint {
  const value = text.trim();
  if (!/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) {
    throw new Error("Use a non-negative number with up to two decimal places.");
  }
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole || "0") * 100n + BigInt(fraction.padEnd(2, "0"));
}

export function decimal(amount: bigint) {
  if (amount < 0n) return "-" + decimalPositive(-amount);
  return decimalPositive(amount);
}

function decimalPositive(amount: bigint) {
  return String(amount / 100n) + "." + String(amount % 100n).padStart(2, "0");
}

export function money(amount: bigint) {
  const absolute = amount < 0n ? -amount : amount;
  const whole = (absolute / 100n).toLocaleString("en-IN");
  const fraction = absolute % 100n ? decimal(absolute).slice(-3) : "";
  return (amount < 0n ? "−" : "") + "₹" + whole + fraction;
}

function allocate(total: bigint, weights: bigint[]) {
  const sum = weights.reduce((a, b) => a + b, 0n);
  const shares = weights.map((w) => (total * w) / sum);
  let leftover = total - shares.reduce((a, b) => a + b, 0n);
  const order = weights.map((w, index) => ({
    index,
    remainder: (total * w) % sum,
  }));
  order.sort((a, b) =>
    a.remainder === b.remainder
      ? a.index - b.index
      : a.remainder > b.remainder
        ? -1
        : 1,
  );
  for (const { index } of order) {
    if (!leftover) break;
    shares[index]++;
    leftover--;
  }
  return shares;
}

export type Transfer = { from: Player; to: Player; amount: bigint };
type Account = { player: Player; balance: bigint };

// Each independent zero-sum group of k accounts needs at least k-1 edges
// if it cannot be split further. Maximize such groups via subset DP.
function minimize(accounts: Account[]): Transfer[] {
  const active = accounts.filter((a) => a.balance !== 0n);
  // A single payer or debtor has exactly one possible minimum plan.
  const owed = active.filter((a) => a.balance > 0n);
  const owes = active.filter((a) => a.balance < 0n);
  if (owed.length === 1)
    return owes.map((a) => ({
      from: a.player,
      to: owed[0].player,
      amount: -a.balance,
    }));
  if (owes.length === 1)
    return owed.map((a) => ({
      from: owes[0].player,
      to: a.player,
      amount: a.balance,
    }));
  const size = 1 << active.length;
  const groups = new Uint8Array(size);
  const last = new Uint8Array(size);
  const totals: bigint[] = [0n];
  const index = (bit: number) => 31 - Math.clz32(bit);
  for (let mask = 1; mask < size; mask++) {
    const low = mask & -mask;
    totals[mask] = totals[mask ^ low] + active[index(low)].balance;
    last[mask] = index(low);
    for (let bits = mask; bits; bits &= bits - 1) {
      const bit = bits & -bits;
      if (groups[mask ^ bit] >= groups[mask]) {
        groups[mask] = groups[mask ^ bit];
        last[mask] = index(bit);
      }
    }
    if (totals[mask] === 0n) groups[mask]++;
  }

  const transfers: Transfer[] = [];
  const debtors: Account[] = [];
  const creditors: Account[] = [];
  for (let mask = size - 1; mask;) {
    const i = last[mask];
    const account = { ...active[i] };
    (account.balance < 0n ? debtors : creditors).push(account);
    mask ^= 1 << i;
    if (totals[mask] !== 0n) continue;
    while (debtors.length) {
      const d = debtors[0],
        c = creditors[0];
      const amount = -d.balance < c.balance ? -d.balance : c.balance;
      transfers.push({ from: d.player, to: c.player, amount });
      d.balance += amount;
      c.balance -= amount;
      if (!d.balance) debtors.shift();
      if (!c.balance) creditors.shift();
    }
  }
  return transfers;
}

export function nameKey(value: string) {
  return value.normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
}

function amount(value: string, field: string) {
  try {
    return hundredths(value || "0");
  } catch {
    throw new Error(
      field + " needs a non-negative number with at most two decimal places.",
    );
  }
}

export function shares(session: Session) {
  const { players } = session;
  if (/[\p{Cc}\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(session.venue))
    throw new Error("Remove hidden formatting from the venue.");
  if (
    session.date &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(session.date) ||
      Number.isNaN(Date.parse(session.date)) ||
      new Date(session.date).toISOString().slice(0, 10) !== session.date)
  )
    throw new Error("Enter a valid session date.");
  if (!players.length || players.length > MAX_PLAYERS) {
    throw new Error(`Add between 1 and ${MAX_PLAYERS} players.`);
  }
  if (
    players.some((p) =>
      /[\p{Cc}\u202a-\u202e\u2066-\u2069\ud800-\udfff]/u.test(p.name),
    )
  )
    throw new Error("Remove hidden formatting from player names.");
  const names = players.map((p) => nameKey(p.name));
  if (
    names.includes("") ||
    new Set(names).size !== players.length ||
    new Set(players.map((p) => p.id)).size !== players.length
  ) {
    throw new Error("Give each player a distinct name.");
  }
  const court = amount(session.court, "Court fee");
  const shuttles = amount(session.shuttles, "Shuttle cost");
  const hours = players.map((p) => {
    if (!p.hours.trim())
      throw new Error("Enter hours for " + p.name + " or 0 if they only paid.");
    return amount(p.hours, "Hours for " + p.name);
  });
  if (!hours.some(Boolean))
    throw new Error("Enter hours for at least one player.");
  const courtShares = allocate(court, hours);
  const shuttleShares = allocate(
    shuttles,
    hours.map((h) => (h ? 1n : 0n)),
  );
  const rows = players.map((player, i) => {
    const paid = amount(player.paid, "Amount paid by " + player.name);
    const share = courtShares[i] + shuttleShares[i];
    return {
      player,
      court: courtShares[i],
      shuttles: shuttleShares[i],
      share,
      paid,
      balance: paid - share,
    };
  });
  const gap = court + shuttles - rows.reduce((sum, r) => sum + r.paid, 0n);
  return {
    court,
    shuttles,
    total: court + shuttles,
    rows,
    gap,
  };
}

export function settle(session: Session) {
  const result = shares(session);
  return { ...result, transfers: result.gap ? [] : minimize(result.rows) };
}

export type Result = ReturnType<typeof settle>;
