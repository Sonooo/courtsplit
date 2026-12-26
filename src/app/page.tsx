"use client";
import { isSample } from "@/lib/storage";

import { basePath } from "@/lib/paths";
import Image from "next/image";
import { SharedSplit } from "@/components/SharedSplit";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Install } from "@/components/Install";
import {
  History,
  Plus,
  Trash2,
  HardDrive,
  Check,
  CopyPlus,
} from "lucide-react";
import { createSession } from "@/lib/storage";
import { exportBackup, repeatSession } from "@/lib/backup";
import { Backup, download } from "@/components/Backup";
import { useLibrary, warnings } from "@/components/useLibrary";
import { Editor } from "@/components/Editor";
import { Dialog } from "@/components/Dialog";

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export default function Home() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(
          basePath + "/sw.js?v=" + process.env.NEXT_PUBLIC_SHELL_VERSION,
        )
        .catch((error) => console.warn("Offline mode unavailable", error));
    }
  }, []);
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => null,
  );
  if (hash === null)
    return <main className="wrap py-8">Loading CourtSplit…</main>;
  if (hash.startsWith("#split")) return <SharedSplit key={hash} hash={hash} />;
  return <Workspace />;
}

function Workspace() {
  const { library, issue, update, reload, recovery, reset } = useLibrary();
  const [history, setHistory] = useState(false);
  function start(session = createSession()) {
    update({
      current: session.id,
      sessions: [session, ...(library?.sessions ?? [])],
    });
    setHistory(false);
    window.scrollTo(0, 0);
  }
  const current = library?.sessions.find((s) => s.id === library.current);
  return (
    <>
      <header>
        <nav className="wrap flex items-center justify-between">
          <div className="brand flex items-center">
            <Image
              src={basePath + "/brand.svg"}
              alt=""
              width={38}
              height={38}
            />
            Court<span>Split</span>
          </div>
          <div className="flex items-center gap-0 sm:gap-4">
            <Install />
            <button
              className="plain"
              aria-label="History"
              disabled={!library}
              onClick={() => setHistory(true)}
            >
              <History />
              <span className="hidden sm:inline">History</span>
            </button>
            <button
              className="primary"
              onClick={() => start()}
              disabled={!library}
            >
              <Plus />
              New session
            </button>
          </div>
        </nav>
      </header>
      <main className="wrap">
        <div
          className="hero"
          style={
            {
              "--court-art": "url(" + basePath + "/play.svg)",
            } as React.CSSProperties
          }
        >
          <h1>
            Session splitter<span>.</span>
          </h1>
          <p>Court fees by playtime. Shuttle costs split equally.</p>
        </div>
        {issue && library && (
          <div className="alert save-warning" role="alert">
            {warnings[issue]}
            <div className="flex flex-wrap gap-2 mt-2">
              <button
                className="secondary"
                onClick={() => download(exportBackup(library))}
              >
                Back up this tab
              </button>
              {issue === "conflict" && (
                <button className="secondary" onClick={reload}>
                  Load latest
                </button>
              )}
              {issue === "unsaved" && (
                <button className="secondary" onClick={() => update(library)}>
                  Retry save
                </button>
              )}
              {issue === "corrupt" && (
                <>
                  <button
                    className="secondary"
                    onClick={() =>
                      download(
                        recovery() ?? "",
                        "courtsplit-recovery-private.json",
                      )
                    }
                  >
                    Save raw data (includes UPI IDs)
                  </button>
                  <button className="danger" onClick={reset}>
                    Reset history
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {current && library ? (
          <Editor
            key={current.id}
            session={current}
            onStart={start}
            stale={issue === "conflict"}
            onChange={(s) =>
              update({
                ...library,
                sessions: library.sessions.map((item) =>
                  item.id === s.id ? s : item,
                ),
              })
            }
          />
        ) : (
          <p>Loading session…</p>
        )}
        <footer>
          <HardDrive />
          {issue ? "In memory only" : "Sessions stay on this device"}
        </footer>
      </main>
      {history && library && (
        <Dialog title="Session history" close={() => setHistory(false)}>
          <p className="text-sm mb-3">
            Use the copy button to play again with the same venue and roster.
            Costs and payments start blank.
          </p>
          <Backup
            library={library}
            apply={(data) => {
              update(data);
              setHistory(false);
              window.scrollTo(0, 0);
            }}
          />
          {library.sessions.map((s) => (
            <div className="history flex items-center" key={s.id}>
              <button
                className="flex-1 text-left min-w-0"
                onClick={() => {
                  update({ ...library, current: s.id });
                  setHistory(false);
                }}
              >
                <b className="flex items-center gap-2">
                  <span className="truncate">
                    {s.venue || "Untitled session"}
                  </span>
                  {isSample(s) ? " (sample)" : ""}
                  {s.id === library.current && <Check />}
                </b>
                <small>
                  {s.date} · {s.players.length} players
                </small>
              </button>
              <button
                className="plain"
                aria-label={"Repeat " + (s.venue || "session")}
                title="New game with this venue and roster"
                onClick={() => start(repeatSession(s))}
              >
                <CopyPlus />
              </button>
              <button
                className="plain remove"
                aria-label={"Delete " + s.venue}
                onClick={() => {
                  if (!confirm("Delete this session from this browser?"))
                    return;
                  const sessions = library.sessions.filter(
                    (item) => item.id !== s.id,
                  );
                  if (!sessions.length) sessions.push(createSession());
                  update({
                    sessions,
                    current:
                      s.id === library.current
                        ? sessions[0].id
                        : library.current,
                  });
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button className="primary mt-4 w-full" onClick={() => start()}>
            <Plus />
            New session
          </button>
        </Dialog>
      )}
    </>
  );
}
