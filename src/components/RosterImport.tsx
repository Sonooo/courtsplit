import { useState } from "react";
import { ClipboardPaste } from "lucide-react";
import type { Player } from "@/lib/settlement";
import { mergeRoster, previewRoster, selectionError } from "@/lib/roster";
import { Dialog } from "./Dialog";

const labels = {
  duplicate: "Duplicate",
  existing: "Already added",
  invalid: "Check name",
};

export function RosterImport({
  players,
  sample,
  apply,
}: {
  players: Player[];
  sample: boolean;
  apply: (players: Player[]) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="import-trigger" onClick={() => setOpen(true)}>
        <ClipboardPaste />
        Import from Playo
      </button>
      {open && (
        <ImportDialog
          players={sample ? [] : players}
          sample={sample}
          close={() => setOpen(false)}
          apply={(roster) => {
            setOpen(false);
            apply(roster);
          }}
        />
      )}
    </>
  );
}

function ImportDialog({
  players,
  sample,
  close,
  apply,
}: {
  players: Player[];
  sample: boolean;
  close: () => void;
  apply: (players: Player[]) => void;
}) {
  const [text, setText] = useState("");
  const [reviewError, setReviewError] = useState("");
  const [hours, setHours] = useState("1");
  const [excluded, setExcluded] = useState<string[]>([]);
  const { entries, available, missing } = previewRoster(text, players);
  const names = entries
    .filter((e) => e.status === "new" && !excluded.includes(e.name))
    .map((e) => e.name);
  const error = selectionError(names.length, available, hours);
  const invalid = entries.some((e) => e.status === "invalid");

  return (
    <Dialog title="Import from Playo" close={close}>
      <div className="import-form">
        <p>
          Paste participant names, one per line or separated by commas. Include
          the host if they played.
        </p>
        <label>
          Player names
          <textarea
            value={text}
            maxLength={3000}
            rows={4}
            placeholder={"Aarav Shah (Host)\nDiya Rao\nKabir Singh"}
            onChange={(e) => {
              setReviewError("");
              setText(e.target.value);
              setExcluded([]);
            }}
          />
        </label>
        <label className="import-hours">
          Hours per new player
          <input
            inputMode="decimal"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </label>
        {invalid && (
          <p role="status" className="import-warning">
            Links and invalid entries are skipped. Paste names only, up to 32
            characters each.
          </p>
        )}
        {entries.length > 0 && (
          <div>
            <b aria-live="polite">
              {names.length} selected · {available} open spots
            </b>
            <ul className="import-preview">
              {entries.map(({ name, status }, i) => (
                <li key={i}>
                  {status === "new" ? (
                    <label>
                      <input
                        type="checkbox"
                        checked={!excluded.includes(name)}
                        onChange={(e) =>
                          setExcluded(
                            e.target.checked
                              ? excluded.filter((n) => n !== name)
                              : [...excluded, name],
                          )
                        }
                      />
                      {name}
                    </label>
                  ) : (
                    <div>
                      <span>{name}</span>
                      <small>{labels[status]}</small>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {text.trim() && !entries.length && (
          <p role="status">No player names found.</p>
        )}
        {error && (
          <p role="alert" className="import-warning">
            {error}
          </p>
        )}
        {reviewError && (
          <p role="alert" className="import-warning">
            {reviewError}
          </p>
        )}
        {sample ? (
          <p>This creates a new session and leaves the sample unchanged.</p>
        ) : (
          <p>
            Existing players, hours and payments stay unchanged.
            {entries.length > 0 && missing.length > 0 && (
              <>
                {" "}
                Kept even though absent from this list:{" "}
                {missing.map((p) => p.name).join(", ")}.
              </>
            )}
          </p>
        )}
        <button
          className="primary w-full"
          disabled={!names.length || Boolean(error)}
          onClick={() => {
            try {
              apply(mergeRoster(players, names, hours));
            } catch {
              setReviewError(
                "Check the names for repeated list numbering or labels.",
              );
            }
          }}
        >
          {names.length
            ? `Import ${names.length} player${names.length === 1 ? "" : "s"}`
            : "Import players"}
        </button>
      </div>
    </Dialog>
  );
}
