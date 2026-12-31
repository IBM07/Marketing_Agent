"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { StateScreen } from "@/components/ui/StateScreen";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StateScreen
      code="Dashboard error"
      title="This section did not load." className="min-h-[60vh]"
      actions={
        <>
          <Button onClick={() => reset()}>Try again</Button>
          
        </>
      }
    >
      This may be temporary. Try again, or pick another section from the menu.
    </StateScreen>
  );
}
