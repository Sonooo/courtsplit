import { useMemo, useState } from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { collection, encodeSplit } from "@/lib/share";
import { money, type Result, type Session } from "@/lib/settlement";
import { validUpi } from "@/lib/upi";
import { Dialog } from "./Dialog";
import { basePath } from "@/lib/paths";

export function ShareSplit({
  session,
  result,
}: {
  session: Session;
  result: Result;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="primary w-full copy" onClick={() => setOpen(true)}>
        <Share2 />
        Share payment link
      </button>
      {open && (
        <Dialog title="Share payment link" close={() => setOpen(false)}>
          <ShareForm session={session} result={result} />
        </Dialog>
      )}
    </>
  );
}

function ShareForm({ session, result }: { session: Session; result: Result }) {
  const [hostId, setHost] = useState("");
  const [upi, setUpi] = useState("");
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const plan = hostId ? collection(result, hostId) : null;
  const url = useMemo(() => {
    if (!hostId || !validUpi(upi) || !plan?.collect) return "";
    try {
      return (
        window.location.origin +
        basePath +
        "/" +
        encodeSplit(session, hostId, upi)
      );
    } catch {
      return "";
    }
  }, [session, hostId, upi, plan?.collect]);
  function reset() {
    setCopied(false);
    setManual(false);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setManual(true);
    }
  }
  async function share() {
    try {
      await navigator.share({
        title: "CourtSplit",
        text: "Check your badminton share. If you still owe money, tap Pay beside your name.",
        url,
      });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError"))
        setManual(true);
    }
  }
  return (
    <div className="share-form">
      <p>
        Choose the host who will collect all outstanding amounts. Use this link
        instead of the individual transfers.
      </p>
      <label>
        Game host
        <select
          value={hostId}
          onChange={(e) => {
            const selected = e.target.value;
            setHost(selected);
            setUpi(session.players.find((p) => p.id === selected)?.upi ?? "");
            reset();
          }}
        >
          <option value="">Choose a player</option>
          {session.players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {plan && (
        <>
          <label>
            Host UPI ID
            <input
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="off"
              value={upi}
              maxLength={128}
              placeholder="name@bank"
              onChange={(e) => {
                setUpi(e.target.value);
                reset();
              }}
            />
          </label>
          <div className="collection-plan">
            <b>
              {plan.host.player.name} collects {money(plan.collect)}
            </b>
            {plan.reimbursements.map((r) => (
              <p key={r.player.id}>
                Host pays {r.player.name} {money(r.balance)}
              </p>
            ))}
            {plan.host.balance < 0n && (
              <p>
                Host contributes {money(-plan.host.balance)} toward
                reimbursements.
              </p>
            )}
          </div>
          {upi && !validUpi(upi) && (
            <p role="alert">Enter a valid UPI ID such as name@bank.</p>
          )}
          {!plan.collect && (
            <p role="status">
              Nobody owes this host a payment. Settle the reimbursements
              directly.
            </p>
          )}
          {plan.collect > 0n && validUpi(upi) && !url && (
            <p role="alert">
              Check the names, date and amounts before sharing.
            </p>
          )}
        </>
      )}
      <p>
        Anyone with the link can see the session, player names, amounts and host
        UPI ID. Links are fixed snapshots. They cannot be revoked and do not
        track payments.
      </p>
      {url && (
        <a
          className="preview-link"
          target="_blank"
          rel="noopener noreferrer"
          href={url}
        >
          Preview player page <ExternalLink />
        </a>
      )}
      <div className="flex gap-2">
        <button className="primary flex-1" disabled={!url} onClick={copy}>
          {copied ? (
            <>
              <Check />
              Link copied
            </>
          ) : (
            <>
              <Copy />
              Copy link
            </>
          )}
        </button>
        {typeof navigator.share === "function" && (
          <button className="secondary" disabled={!url} onClick={share}>
            <Share2 />
            Share
          </button>
        )}
      </div>
      {manual && (
        <label>
          Copy this link
          <input readOnly value={url} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </div>
  );
}
