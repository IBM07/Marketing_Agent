"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { StateScreen } from "@/components/ui/StateScreen";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StateScreen
      code="Application error"
      title="Something broke on this page."
      actions={
        <>
          <Button onClick={() => reset()}>Try again</Button>
          <ButtonLink href="/" variant="outline">Go Home</ButtonLink>
        </>
      }
    >
      Try again, or go back to the home page.
    </StateScreen>
  );
}
