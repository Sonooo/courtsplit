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

export function settle(session: Session) {
  const { players } = session;
  if (!players.length || players.length > MAX_PLAYERS) {
    throw new Error(`Add between 1 and ${MAX_PLAYERS} players.`);
  }
  const names = players.map((p) => p.name.trim().toLowerCase());
  if (
    names.includes("") ||
    new Set(names).size !== players.length ||
    new Set(players.map((p) => p.id)).size !== players.length
  ) {
    throw new Error("Give each player a distinct name.");
  }
  const court = hundredths(session.court || "0");
  const shuttles = hundredths(session.shuttles || "0");
  const hours = players.map((p) => hundredths(p.hours || "0"));
  if (!hours.some(Boolean))
    throw new Error("Enter hours for at least one player.");
  const courtShares = allocate(court, hours);
  const shuttleShares = allocate(
    shuttles,
    hours.map((h) => (h ? 1n : 0n)),
  );
  const rows = players.map((player, i) => {
    const paid = hundredths(player.paid || "0");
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
    transfers: gap ? [] : minimize(rows),
  };
}

export type Result = ReturnType<typeof settle>;
