import { isSample } from "@/lib/storage";
import {
  CalendarDays,
  MapPin,
  UsersRound,
  Plus,
  Ellipsis,
  Trash2,
  ArrowDown,
} from "lucide-react";
import { useState } from "react";
import { MAX_PLAYERS, type Session, type Player } from "@/lib/settlement";
import { RosterImport } from "./RosterImport";
import { createSession, newPlayer } from "@/lib/storage";
import { Results } from "./Results";
import { Dialog } from "./Dialog";
import { validUpi } from "@/lib/upi";

export function Avatar({ name, index }: { name: string; index: number }) {
  return (
    <span className={"avatar tone" + (index % 6)} aria-hidden>
      {name.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}

export function Editor({
  session: s,
  onStart,
  stale,
  onChange,
}: {
  session: Session;
  stale: boolean;
  onStart: (session: Session) => void;
  onChange: (s: Session) => void;
}) {
  const [selected, select] = useState("");
  const player = s.players.find((p) => p.id === selected);
  function patch(id: string, data: Partial<Player>) {
    onChange({
      ...s,
      players: s.players.map((p) => (p.id === id ? { ...p, ...data } : p)),
    });
  }
  return (
    <div className="workspace">
      <div className="flex flex-col gap-5 min-w-0">
        <section className="card pad">
          <div className="flex items-center justify-between mb-5">
            <h2>
              <i>
                <CalendarDays />
              </i>
              Session details
            </h2>
            {isSample(s) && <span className="chip">Sample</span>}
          </div>
          <div className="fields grid grid-cols-2 gap-x-4 gap-y-4">
            <label>
              Date
              <input
                type="date"
                value={s.date}
                onChange={(e) => onChange({ ...s, date: e.target.value })}
              />
            </label>
            <label>
              Venue
              <div className="field">
                <MapPin />
                <input
                  maxLength={80}
                  placeholder="Court name"
                  value={s.venue}
                  onChange={(e) => onChange({ ...s, venue: e.target.value })}
                />
              </div>
            </label>
            <label>
              Court fee
              <div className="field">
                ₹
                <input
                  inputMode="decimal"
                  maxLength={128}
                  placeholder="0"
                  value={s.court}
                  onChange={(e) => onChange({ ...s, court: e.target.value })}
                />
              </div>
            </label>
            <label>
              Shuttle cost
              <div className="field">
                ₹
                <input
                  inputMode="decimal"
                  maxLength={128}
                  placeholder="0"
                  value={s.shuttles}
                  onChange={(e) => onChange({ ...s, shuttles: e.target.value })}
                />
              </div>
            </label>
          </div>
        </section>
        <section className="card pad">
          <div className="flex items-center justify-between mb-5">
            <h2>
              <i>
                <UsersRound />
              </i>
              Players<span className="count">{s.players.length}</span>
            </h2>
            <button
              className="secondary"
              disabled={s.players.length >= MAX_PLAYERS}
              onClick={() => {
                const p = newPlayer();
                onChange({ ...s, players: [...s.players, p] });
                requestAnimationFrame(() =>
                  document.getElementById("player-" + p.id)?.focus(),
                );
              }}
            >
              <Plus />
              Add player
            </button>
          </div>
          <RosterImport
            players={s.players}
            sample={isSample(s)}
            apply={(players) => {
              if (isSample(s)) onStart({ ...createSession(), players });
              else onChange({ ...s, players });
            }}
          />
          <div className="roster labels">
            <span>Name</span>
            <span>Hours</span>
            <span>Paid upfront</span>
          </div>
          {s.players.map((p, i) => (
            <div className="roster row" key={p.id}>
              <div className="flex items-center gap-2 min-w-0">
                <Avatar index={i} name={p.name} />
                <div className="min-w-0">
                  <input
                    id={"player-" + p.id}
                    aria-label={`Player ${i + 1} name`}
                    maxLength={32}
                    className="name"
                    placeholder="Name"
                    value={p.name}
                    onChange={(e) =>
                      patch(p.id, { name: e.target.value, upi: "" })
                    }
                  />
                  {p.guest && <small className="block ml-1">Guest</small>}
                </div>
              </div>
              <div className="field">
                <input
                  aria-label={`Player ${i + 1} hours`}
                  inputMode="decimal"
                  maxLength={128}
                  placeholder="0"
                  value={p.hours}
                  onChange={(e) => patch(p.id, { hours: e.target.value })}
                />
                h
              </div>
              <div className="field">
                ₹
                <input
                  aria-label={`Player ${i + 1} paid upfront`}
                  inputMode="decimal"
                  maxLength={128}
                  placeholder="0"
                  value={p.paid}
                  onChange={(e) => patch(p.id, { paid: e.target.value })}
                />
              </div>
              <button
                className="plain"
                title="Guest, UPI ID or remove player"
                aria-label={"Options for " + (p.name || "player " + (i + 1))}
                onClick={() => select(p.id)}
              >
                <Ellipsis />
              </button>
            </div>
          ))}
          <p className="hint">
            Use ••• to mark a guest, add a UPI ID or remove a player.
          </p>
        </section>
        <a className="jump" href="#results">
          <ArrowDown />
          View split
        </a>
      </div>
      {stale ? (
        <section id="results" className="card pad self-start" role="status">
          Load the latest sessions before requesting payments.
        </section>
      ) : (
        <Results
          session={s}
          edit={(id, upi) => patch(id, { upi })}
          useSample={() => {
            if (
              confirm(
                "Make a new session with these names and amounts? Check each payment before sharing.",
              )
            )
              onStart({
                ...createSession(),
                venue: s.venue,
                date: s.date,
                court: s.court,
                shuttles: s.shuttles,
                players: s.players.map((p) => ({
                  ...p,
                  id: newPlayer().id,
                  upi: "",
                })),
              });
          }}
        />
      )}
      {player && (
        <Dialog
          title={player.name || "Player options"}
          close={() => select("")}
        >
          <label className="flex gap-2 mb-5 items-center">
            <input
              type="checkbox"
              checked={player.guest}
              onChange={(e) => patch(selected, { guest: e.target.checked })}
            />
            Guest player
          </label>
          <label>
            UPI ID (optional)
            <input
              placeholder="name@bank"
              maxLength={128}
              autoCapitalize="none"
              spellCheck={false}
              value={player.upi}
              onChange={(e) => patch(selected, { upi: e.target.value })}
            />
          </label>
          <p className="hint">
            {player.upi && !validUpi(player.upi)
              ? "Enter a valid UPI ID to enable payments."
              : "Stored on this device. Changing the name clears this ID."}
          </p>
          <div className="flex justify-between mt-6">
            <button
              className="danger"
              disabled={s.players.length === 1}
              onClick={() => {
                if (
                  (player.paid || player.upi) &&
                  !confirm("Remove this player and their payment details?")
                )
                  return;
                onChange({
                  ...s,
                  players: s.players.filter((p) => p.id !== selected),
                });
                select("");
              }}
            >
              <Trash2 />
              Remove player
            </button>
            <button className="primary" onClick={() => select("")}>
              Done
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
