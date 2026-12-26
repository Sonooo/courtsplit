import { useEffect, useRef, useState } from "react";
import {
  createSession,
  parseLibrary,
  save,
  storageKey,
  StorageConflict,
  type Library,
} from "@/lib/storage";

type Issue = "conflict" | "corrupt" | "unavailable" | "unsaved";
export const warnings = {
  conflict:
    "Another tab changed your history. Back up this tab before loading the latest sessions.",
  unavailable:
    "Browser storage is unavailable. Changes will only last in this tab.",
  corrupt:
    "Saved history could not be read. It is still on this device. Save a recovery file before resetting.",
  unsaved:
    "Changes could not be saved. Back up this tab before leaving or freeing up space.",
};

export function useLibrary() {
  const [library, setLibrary] = useState<Library>();
  const [issue, setIssue] = useState<Issue>();
  const previous = useRef<string | null>(null);
  const dirty = useRef(false);

  useEffect(() => {
    function read() {
      try {
        previous.current = localStorage.getItem(storageKey);
        setLibrary(parseLibrary(previous.current));
      } catch {
        const session = createSession();
        setLibrary({ current: session.id, sessions: [session] });
        setIssue(previous.current === null ? "unavailable" : "corrupt");
      }
    }
    function changed(event: StorageEvent) {
      if (
        (event.key === storageKey || event.key === null) &&
        event.newValue !== previous.current
      ) {
        setIssue("conflict");
      }
    }
    function leaving(event: BeforeUnloadEvent) {
      if (dirty.current) {
        event.preventDefault();
        event.returnValue = true;
      }
    }
    const frame = requestAnimationFrame(read);
    window.addEventListener("storage", changed);
    window.addEventListener("beforeunload", leaving);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("storage", changed);
      window.removeEventListener("beforeunload", leaving);
    };
  }, []);

  function update(data: Library, reset = false) {
    setLibrary(data);
    dirty.current = true;
    if (issue && issue !== "unsaved" && !reset) return;
    try {
      previous.current = save(data, previous.current);
      dirty.current = false;
      setIssue(undefined);
    } catch (error) {
      setIssue(
        error instanceof StorageConflict
          ? "conflict"
          : reset
            ? "corrupt"
            : "unsaved",
      );
    }
  }
  function reload() {
    if (
      dirty.current &&
      !confirm("Discard unsaved edits in this tab and load saved history?")
    )
      return;
    try {
      const raw = localStorage.getItem(storageKey);
      const fresh = parseLibrary(raw);
      previous.current = raw;
      dirty.current = false;
      setLibrary(fresh);
      setIssue(undefined);
    } catch {
      setIssue("unavailable");
    }
  }
  function recovery() {
    return previous.current;
  }
  function reset() {
    if (
      issue === "corrupt" &&
      library &&
      confirm(
        "Replace unreadable history with the sessions in this tab? This cannot be undone.",
      )
    )
      update(library, true);
  }
  return { library, issue, update, reload, recovery, reset };
}
