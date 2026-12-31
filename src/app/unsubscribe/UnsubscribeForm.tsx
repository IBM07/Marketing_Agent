"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";

/** Opting out takes a click, so mail scanners that open links cannot unsubscribe anyone. */
export function UnsubscribeForm({ email, workspaceId }: { email: string; workspaceId: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");

  const confirm = async () => {
    setState("busy");
    try {
      const res = await fetch("/api/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, workspaceId }),
      });
      setState(res.ok ? "done" : "failed");
    } catch {
      setState("failed");
    }
  };

  if (state === "done") {
    return (
      <p role="status" className="text-signal">
        You have been unsubscribed. No further emails will be sent to you.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="break-words text-ink-2">
        Stop emails to <span className="font-mono text-ink">{email}</span>?
      </p>
      <Button onClick={confirm} busy={state === "busy"}>Unsubscribe</Button>
      {state === "failed" && <p role="alert" className="text-sm text-danger">That did not work. Please try again.</p>}
    </div>
  );
}
