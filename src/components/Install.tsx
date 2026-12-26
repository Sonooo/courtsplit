"use client";

import { basePath } from "@/lib/paths";
import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { Dialog } from "./Dialog";

interface InstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function Install() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register(
          basePath + "/sw.js?v=" + process.env.NEXT_PUBLIC_SHELL_VERSION,
        )
        .catch((error) => console.warn("Offline mode unavailable", error));
    }

    function ready(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }
    function complete() {
      setInstalled(true);
      setHelp(false);
    }

    window.addEventListener("beforeinstallprompt", ready);
    window.addEventListener("appinstalled", complete);
    return () => {
      window.removeEventListener("beforeinstallprompt", ready);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);

  async function install() {
    if (!prompt) {
      setHelp(true);
      return;
    }
    setPrompt(null);
    try {
      await prompt.prompt();
      if ((await prompt.userChoice).outcome === "accepted") setInstalled(true);
    } catch {
      setHelp(true);
    }
  }

  if (installed) return null;
  return (
    <>
      <button
        className="plain install"
        aria-label="Install CourtSplit"
        title="Install CourtSplit"
        onClick={install}
      >
        <Download />
        <span className="hidden sm:inline">Install</span>
      </button>
      {help && (
        <Dialog title="Install CourtSplit" close={() => setHelp(false)}>
          {!window.isSecureContext && (
            <p className="alert">
              Open CourtSplit over HTTPS to install it on your phone.
            </p>
          )}
          <p className="mb-4">
            <b>iPhone or iPad</b>
            <br />
            Open this page in Safari. Tap Share, then Add to Home Screen. Turn
            on Open as Web App if shown, then tap Add.
          </p>
          <p className="mb-4">
            <b>Android</b>
            <br />
            In Chrome, tap ⋮, then Add to Home screen and Install.
          </p>
          <p className="hint">
            If CourtSplit is already installed, open it from your home screen.
          </p>
          {prompt && (
            <button className="primary mt-4 w-full" onClick={install}>
              Install app
            </button>
          )}
        </Dialog>
      )}
    </>
  );
}
