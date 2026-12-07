import type { ReactNode } from "react";

// Shared layout for the static legal pages (/privacy, /terms).

export function LegalPage({ title, lead, enactedOn, children }: {
  title: string;
  lead: ReactNode;
  enactedOn: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-4 sm:py-8">
      <header className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{lead}</p>
      </header>
      {children}
      <p className="text-right text-sm text-muted-foreground">制定日: {enactedOn}</p>
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">{children}</div>
    </section>
  );
}
