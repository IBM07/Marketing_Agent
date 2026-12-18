import SiteNav from "./SiteNav";
import SiteFooter from "./SiteFooter";

export function LegalPage({ title, sections }: { title: string; sections: [string, string][] }) {
  return (
    <>
      <SiteNav />
      <main id="main" className="mx-auto max-w-[1000px] px-5 pb-24 pt-32 sm:px-10">
        <h1 className="font-display text-h1 font-semibold">{title}</h1>
        <p className="label mt-4">Last updated: {new Date().toLocaleDateString()}</p>
        <div className="mt-12 border-t border-line">
          {sections.map(([heading, text], i) => (
            <section key={heading} className="grid grid-cols-1 gap-3 border-b border-line py-8 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-10">
              <h2 className="font-display text-xl font-semibold">
                {i + 1}. {heading}
              </h2>
              <p className="max-w-[65ch] leading-relaxed text-ink-2">{text}</p>
            </section>
          ))}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
