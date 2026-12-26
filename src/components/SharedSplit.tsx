import { useRef } from "react";
import Image from "next/image";
import { ArrowUpRight, Wallet } from "lucide-react";
import { basePath } from "@/lib/paths";
import { money } from "@/lib/settlement";
import { readSplit } from "@/lib/share";
import { paymentLink } from "@/lib/upi";

export function SharedSplit({ hash }: { hash: string }) {
  const attempts = useRef(new Set<string>());
  const split = readSplit(hash);
  const home = basePath + "/";
  return (
    <>
      <header>
        <nav className="wrap flex items-center justify-between">
          <a href={home} className="brand flex items-center">
            <Image
              src={basePath + "/brand.svg"}
              alt=""
              width={38}
              height={38}
            />
            Court<span>Split</span>
          </a>
          <span className="chip">Shared split</span>
        </nav>
      </header>
      <main className="wrap shared">
        {!split ? (
          <div className="card pad" role="alert">
            <h2>This link is incomplete or invalid</h2>
            <p className="my-4">Ask the host for a fresh link before paying.</p>
            <a className="secondary" href={home}>
              Open CourtSplit
            </a>
          </div>
        ) : (
          <>
            <h1>{split.venue || "Badminton session"}</h1>
            <p className="mt-1 mb-5">
              {split.date && split.date.split("-").reverse().join("/") + " · "}
              {split.result.rows.length} players
            </p>
            <section className="card overflow-hidden">
              <div className="total">
                <div className="flex items-center gap-2">
                  <Wallet />
                  Session total
                </div>
                <h2>{money(split.result.total)}</h2>
                <div className="costs">
                  <span>
                    Court <b>{money(split.result.court)}</b>
                  </span>
                  <span>
                    Shuttles <b>{money(split.result.shuttles)}</b>
                  </span>
                </div>
              </div>
              <div className="pad">
                <div className="collection-plan">
                  <small>Game host · UPI recipient</small>
                  <h3>{split.host.player.name}</h3>
                  <strong>{split.host.player.upi}</strong>
                </div>
                <h2 className="mt-6">Player shares</h2>
                <p className="hint">
                  Tap Pay beside your name. Confirm the UPI ID with your host
                  and check the amount in your UPI app. Payments aren’t tracked
                  here. If you’ve already paid, don’t pay again.
                </p>
                {split.result.rows.map((row) => {
                  const { player, share, paid, balance } = row;
                  return (
                    <div className="item share-row" key={player.id}>
                      <div className="min-w-0">
                        <b>{player.name}</b>
                        {row === split.host && (
                          <span className="chip ml-2">Host</span>
                        )}
                        <p>
                          {player.hours || "0"} h · Share {money(share)}
                        </p>
                        <small>Paid upfront {money(paid)}</small>
                      </div>
                      {row === split.host ? (
                        <strong>
                          {split.collect > 0n
                            ? "Collects " + money(split.collect)
                            : "No collection"}
                          {balance < 0n && (
                            <small className="block">
                              Contributes {money(-balance)}
                            </small>
                          )}
                        </strong>
                      ) : balance < 0n ? (
                        <a
                          className="primary"
                          aria-label={`Pay ${money(-balance)} for ${player.name} via UPI`}
                          onClick={(event) => {
                            const key = player.id;
                            if (
                              attempts.current.has(key) &&
                              !confirm(
                                "You opened this payment already. Check your UPI history first. Open it again?",
                              )
                            )
                              event.preventDefault();
                            else attempts.current.add(key);
                          }}
                          href={paymentLink({
                            from: player,
                            to: split.host.player,
                            amount: -balance,
                          })}
                        >
                          Pay {money(-balance)}
                          <ArrowUpRight />
                        </a>
                      ) : (
                        <strong>
                          {balance > 0n
                            ? "Host owes " + money(balance)
                            : "Nothing due"}
                        </strong>
                      )}
                    </div>
                  );
                })}
                <p className="hint">
                  Open on a phone with a UPI app. If the button doesn’t open it,
                  use the host’s UPI ID above.
                </p>
              </div>
            </section>
            <a className="secondary my-6" href={home}>
              Open CourtSplit
            </a>
          </>
        )}
      </main>
    </>
  );
}
