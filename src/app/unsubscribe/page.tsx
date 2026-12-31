import type { Metadata } from "next";
import { UnsubscribeForm } from "./UnsubscribeForm";

export const metadata: Metadata = {
  title: "Unsubscribe | HyperDrive AI",
  robots: { index: false },
};

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ email?: string; workspaceId?: string }> }) {
  const { email, workspaceId } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <h1 className="mb-5 font-display text-h2 font-semibold">Unsubscribe</h1>
      {email && workspaceId ? (
        <UnsubscribeForm email={email} workspaceId={workspaceId} />
      ) : (
        <p className="text-ink-2">This link is incomplete. Open the unsubscribe link in the email again.</p>
      )}
    </main>
  );
}
