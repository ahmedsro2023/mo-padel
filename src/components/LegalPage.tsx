import { Container } from "@/components/ui";
import type { LegalDoc } from "@/content/legal";
import { LEGAL_UPDATED } from "@/content/legal";
import { fill } from "@/i18n";
import { getT } from "@/i18n/server";
import { fmtDay } from "./format";

export async function LegalPage({ doc }: { doc: LegalDoc }) {
  const t = await getT();
  const contact = process.env.CONTACT_EMAIL;
  return (
    <main>
      <Container className="mt-6 max-w-3xl">
        <article className="glass rounded-[30px] p-6 md:p-10">
          <h1 className="text-3xl font-extrabold md:text-4xl">{doc.title}</h1>
          <p className="mt-1 text-sm text-muted">{fill(t.legal.updated, { date: fmtDay(LEGAL_UPDATED, t.locale) })}</p>
          <p className="mt-5 text-lg leading-relaxed">{doc.intro}</p>
          {doc.sections.map(s => (
            <section key={s.h} className="mt-7">
              <h2 className="text-xl font-bold">{s.h}</h2>
              <ul className="mt-2 list-disc space-y-1.5 ps-5 leading-relaxed text-ink/85">
                {s.p.map(x => <li key={x}>{x}</li>)}
              </ul>
            </section>
          ))}
          {contact && (
            <p className="mt-8 border-t border-ink/10 pt-5 text-sm">
              <a href={`mailto:${contact}`} className="font-semibold text-blue underline" dir="ltr">{contact}</a>
            </p>
          )}
        </article>
      </Container>
    </main>
  );
}
