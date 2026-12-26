import { isSample } from "@/lib/storage";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  MessageCircle,
  Wallet,
} from "lucide-react";
import { money, settle, type Session, type Transfer } from "@/lib/settlement";
import { paymentLink, summary, validUpi } from "@/lib/upi";
import { ShareSplit } from "./ShareSplit";
import { Dialog } from "./Dialog";

function Payment({
  transfer: t,
  edit,
  sample,
}: {
  sample: boolean;
  transfer: Transfer;
  edit: (id: string, upi: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const valid = validUpi(t.to.upi);
  return (
    <div className="transfer">
      <div className="route">
        <span>{t.from.name}</span>
        <ArrowRight />
        <span>{t.to.name}</span>
      </div>
      <strong>{money(t.amount)}</strong>
      {!sample && (
        <button
          className="upi"
          aria-label={`UPI payment from ${t.from.name} to ${t.to.name}`}
          onClick={() => setOpen(true)}
        >
          UPI
          <ArrowUpRight />
        </button>
      )}
      {open && (
        <Dialog title="Pay with UPI" close={() => setOpen(false)}>
          <p className="mb-4">
            {t.from.name} pays <b>{money(t.amount)}</b> to <b>{t.to.name}</b>
          </p>
          <label>
            UPI ID for {t.to.name}
            <input
              autoCapitalize="none"
              spellCheck={false}
              placeholder="name@bank"
              value={t.to.upi}
              maxLength={128}
              onChange={(e) => edit(t.to.id, e.target.value)}
            />
          </label>
          {!valid && (
            <p className="hint">
              Enter a valid recipient UPI ID to enable the payment link.
            </p>
          )}
          {valid && (
            <>
              <p className="hint">
                Verify the recipient and amount in your UPI app before paying.
                CourtSplit cannot confirm payments.
              </p>
              <a className="primary mt-5" href={paymentLink(t)}>
                Open UPI app
                <ArrowUpRight />
              </a>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}

function Copy({ message }: { message: string }) {
  const [status, setStatus] = useState("");
  return (
    <>
      <button
        className="secondary w-full mt-3 min-h-11"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(message);
            setStatus("copied");
            setTimeout(() => setStatus(""), 2300);
          } catch {
            setStatus("manual");
          }
        }}
      >
        {status === "copied" ? (
          <>
            <Check />
            Summary copied
          </>
        ) : (
          <>
            <MessageCircle />
            Copy WhatsApp summary
          </>
        )}
      </button>
      {status === "manual" && (
        <Dialog title="Copy summary" close={() => setStatus("")}>
          <textarea
            className="w-full border p-2 rounded-lg"
            aria-label="Summary"
            rows={12}
            readOnly
            value={message}
            onFocus={(e) => e.target.select()}
          />
        </Dialog>
      )}
    </>
  );
}

function calculate(s: Session) {
  try {
    return settle(s);
  } catch (error) {
    return error instanceof Error
      ? error.message
      : "Check the session details.";
  }
}

export function Results({
  session: s,
  edit,
  useSample,
}: {
  useSample: () => void;
  session: Session;
  edit: (id: string, upi: string) => void;
}) {
  const [breakdown, show] = useState(false);
  const result = calculate(s);
  return (
    <section id="results" className="card self-start overflow-hidden">
      <div className="total">
        <div className="flex gap-2 items-center">
          <Wallet />
          Total expense
        </div>
        <h2>{typeof result === "string" ? "—" : money(result.total)}</h2>
        {typeof result !== "string" && (
          <div className="costs">
            <span>
              Court <b>{money(result.court)}</b>
            </span>
            <span>
              Shuttles <b>{money(result.shuttles)}</b>
            </span>
          </div>
        )}
      </div>
      <div className="pad">
        {typeof result === "string" ? (
          <p role="status">{result}</p>
        ) : (
          <>
            <div className="switch">
              <button aria-pressed={!breakdown} onClick={() => show(false)}>
                Transfers
              </button>
              <button aria-pressed={breakdown} onClick={() => show(true)}>
                Breakdown
              </button>
            </div>
            {result.gap !== 0n && (
              <p className="alert" role="status">
                {result.gap > 0n
                  ? "Record another " + money(result.gap) + " paid upfront."
                  : "Upfront payments exceed costs by " +
                    money(-result.gap) +
                    "."}{" "}
                Match upfront payments to costs to share a payment link.
              </p>
            )}
            {breakdown ? (
              <>
                <p className="hint">
                  Court by hours · Shuttles equally among players with hours
                </p>
                {result.rows.map((r) => (
                  <div className="item" key={r.player.id}>
                    <div className="flex justify-between gap-2">
                      <b>
                        {r.player.name}
                        {r.player.guest ? " (guest)" : ""}
                      </b>
                      <strong>{money(r.share)}</strong>
                    </div>
                    <small>
                      Court {money(r.court)} + shuttles {money(r.shuttles)}
                    </small>
                    <div className="flex justify-between text-sm mt-1">
                      <span>Paid {money(r.paid)}</span>
                      <b className={r.balance < 0n ? "debit" : "credit"}>
                        {r.balance < 0n
                          ? "Owes " + money(-r.balance)
                          : r.balance > 0n
                            ? "Gets " + money(r.balance)
                            : "Even"}
                      </b>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              result.gap === 0n && (
                <>
                  <div className="flex justify-between items-center mt-6 mb-1">
                    <h3>Who pays whom</h3>
                    <small>
                      {result.transfers.length} transfer
                      {result.transfers.length === 1 ? "" : "s"}
                    </small>
                  </div>
                  {result.transfers.map((t) => (
                    <Payment
                      key={JSON.stringify([t.from.id, t.to.id])}
                      transfer={t}
                      edit={edit}
                      sample={isSample(s)}
                    />
                  ))}
                  {!result.transfers.length && (
                    <p className="my-5 credit">
                      {result.total
                        ? "All settled!"
                        : "Enter your session costs to get started."}
                    </p>
                  )}
                </>
              )
            )}
            {result.gap === 0n &&
              result.total > 0n &&
              (isSample(s) ? (
                <>
                  <p className="hint">
                    This is a sample. Payment links are off until you create a
                    session.
                  </p>
                  <button className="primary w-full mt-3" onClick={useSample}>
                    Use these details
                  </button>
                </>
              ) : (
                <>
                  {result.transfers.length > 0 && (
                    <ShareSplit session={s} result={result} />
                  )}
                  <Copy key={summary(s, result)} message={summary(s, result)} />
                </>
              ))}
          </>
        )}
      </div>
    </section>
  );
}
