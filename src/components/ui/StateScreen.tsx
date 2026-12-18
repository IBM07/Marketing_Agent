import type { ReactNode } from "react";

/** Full-area message for not-found and error states. */
export function StateScreen({ code, title, children, actions, className = "min-h-screen" }: {
  code: string;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-start justify-center gap-5 px-6 py-16 sm:px-16 ${className}`}>
      <p className="label !text-signal">{code}</p>
      <h1 className="max-w-[16ch] font-display text-h1 font-semibold">{title}</h1>
      <p className="max-w-md text-ink-2">{children}</p>
      <div className="flex flex-wrap gap-3">{actions}</div>
    </div>
  );
}
