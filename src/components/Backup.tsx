import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { exportBackup, restoreBackup } from "@/lib/backup";
import type { Library } from "@/lib/storage";

export function download(data: string, name = "courtsplit-backup.json") {
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function Backup({
  library,
  apply,
}: {
  library: Library;
  apply: (data: Library) => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  async function read(backup: File) {
    try {
      if (backup.size > 16 * 1024 * 1024) {
        setNotice("Choose a CourtSplit backup under 16 MB.");
        return;
      }
      const data = restoreBackup(library, await backup.text());
      const count = data.sessions.length - library.sessions.length;
      if (!count) {
        setNotice("All these sessions are already in history.");
        return;
      }
      if (
        confirm(
          `Add ${count} saved session(s)? Existing sessions will stay unchanged.`,
        )
      ) {
        apply(data);
      }
    } catch {
      setNotice(
        "This file isn’t a valid CourtSplit backup. Nothing was imported.",
      );
    }
  }
  return (
    <div className="backup">
      <div className="flex gap-2">
        <button
          className="secondary flex-1"
          onClick={() => download(exportBackup(library))}
        >
          <Download />
          Back up
        </button>
        <button
          className="secondary flex-1"
          onClick={() => file.current?.click()}
        >
          <Upload />
          Restore
        </button>
        <input
          type="file"
          accept=".json,application/json"
          ref={file}
          hidden
          aria-label="Choose backup"
          onChange={(e) => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (selected) void read(selected);
          }}
        />
      </div>
      <p className="hint">
        Clearing browser data removes sessions. Backups include names and
        amounts but omit UPI IDs. Keep the file private.
      </p>
      {notice && (
        <p className="alert" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
