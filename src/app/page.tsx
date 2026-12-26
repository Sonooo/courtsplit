"use client";

import { basePath } from "@/lib/paths";
import Image from "next/image";
import { SharedSplit } from "@/components/SharedSplit";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Install } from "@/components/Install";
import { History, Plus, Trash2, HardDrive, Check } from "lucide-react";
import { createSession, load, save, type Library } from "@/lib/storage";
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
  if (hash.startsWith("#split")) return <SharedSplit hash={hash} />;
  return <Workspace />;
}

function Workspace() {
  const [library, setLibrary] = useState<Library>();
  const [history, setHistory] = useState(false);
  const [warning, setWarning] = useState("");
  const [blocked, setBlocked] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setLibrary(load());
      } catch {
        setBlocked(true);
        setWarning(
          "Saved sessions unavailable. Changes will stay in memory only.",
        );
        setLibrary({
          current: "temporary",
          sessions: [{ ...createSession(), id: "temporary" }],
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  function update(data: Library) {
    setLibrary(data);
    if (!blocked) {
      try {
        save(data);
        setWarning("");
      } catch {
        setWarning("Couldn’t save to this browser. Keep this tab open.");
      }
    }
  }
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
        {warning && (
          <p role="alert" className="alert">
            {warning}
          </p>
        )}
        {current && library ? (
          <Editor
            key={current.id}
            session={current}
            onStart={start}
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
          {warning ? "In memory only" : "Sessions stay on this device"}
        </footer>
      </main>
      {history && library && (
        <Dialog title="Session history" close={() => setHistory(false)}>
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
                  {s.id === "demo" ? " (sample)" : ""}
                  {s.id === library.current && <Check />}
                </b>
                <small>
                  {s.date} · {s.players.length} players
                </small>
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
