import { useEffect } from 'react';
import { ARCHETYPES, ARCHETYPE_SHOWCASE, typeSlug, withArticle, type ArchetypeId } from '../data/archetypes';
import { SiteShell } from '../components/SiteShell';
import { TypeTile } from '../components/TypeTile';
import { Link } from '../components/Link';
import { LandingCard } from '../components/LandingCard';
import { FitWidth } from '../components/FitWidth';
import { CARD_WIDTH } from '../components/CardFace';
import { ON_COLOR, TypeMark } from '../components/brand';
import { trackEvent } from '../lib/analytics';

const LEGEND = ['Press', 'Bench', 'Squat', 'Deadlift'];

/** /types: the whole set, and how to read a mark. */
export function TypesIndex({ onStart }: { onStart: () => void }) {
  return (
    <SiteShell tab="types" wide>
      <section className="pt-10 md:pt-16">
        <p className="eyebrow">The lifter types</p>
        <h1 className="font-display mt-3 text-[64px] font-extrabold uppercase leading-[0.86] text-text md:text-[104px]">
          Ten types.
        </h1>
        <div className="mt-6 grid gap-8 md:grid-cols-[1.3fr_1fr] md:items-end">
          <p className="max-w-xl text-[17px] leading-relaxed text-text2">
            Your type comes from your compound lifts: which half of your body leads, by how much, and whether one lift
            towers over the rest. No type is a loser. Each one is something you'd post.
          </p>
          <figure className="flex items-end gap-4 md:justify-end" aria-label="How to read a mark: four bars for press, bench, squat and deadlift">
            <div className="flex items-end gap-[5px]" aria-hidden>
              {LEGEND.map((l, i) => (
                <div key={l} className="flex w-[52px] flex-col items-center gap-2">
                  <span className="block w-full rounded-[3px] bg-text" style={{ height: [30, 44, 22, 26][i] }} />
                  <span className="text-[12px] font-semibold text-textmut">{l}</span>
                </div>
              ))}
            </div>
            <figcaption className="max-w-[9rem] pb-7 text-[13px] leading-snug text-textmut">
              Every mark is the shape of its type.
            </figcaption>
          </figure>
        </div>
      </section>

      <ul className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {ARCHETYPE_SHOWCASE.map((id) => (
          <li key={id}>
            <TypeTile id={id} onClick={() => trackEvent('type_tile_clicked', { archetype: ARCHETYPES[id].name, from: 'types' })} />
          </li>
        ))}
      </ul>

      <div className="mt-12 flex flex-col items-start gap-3 border-t border-line pt-8 md:flex-row md:items-center md:justify-between">
        <p className="text-[17px] text-text2">Each mark is four bars: press, bench, squat, deadlift.</p>
        <button
          onClick={onStart}
          className="inline-flex h-[54px] items-center rounded-full bg-accent px-8 text-[16px] font-semibold text-ink hover:bg-accent-dim"
        >
          Find out which one you are
        </button>
      </div>
    </SiteShell>
  );
}

/** /types/:slug: one type, as a poster. */
export function TypePage({ id, onStart }: { id: ArchetypeId; onStart: () => void }) {
  const a = ARCHETYPES[id];
  const rival = ARCHETYPES[a.rival];
  const n = ARCHETYPE_SHOWCASE.indexOf(id) + 1;

  useEffect(() => {
    trackEvent('type_page_viewed', { archetype: a.name });
  }, [a.name]);

  return (
    <SiteShell tab="types" wide>
      <nav aria-label="Breadcrumb" className="pt-6 text-[14px] text-textmut">
        <Link to="/types" className="hover:text-text">
          Types
        </Link>
        <span className="mx-2">/</span>
        <span className="text-text2">{a.name}</span>
      </nav>

      <section className="mt-4 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16">
        <div>
          <div className="rounded-3xl px-6 pt-6 pb-8 md:px-10 md:pt-8 md:pb-12" style={{ background: a.color, color: ON_COLOR }}>
            <div className="flex items-start justify-between">
              <span className="text-[13px] font-semibold uppercase tracking-[0.08em] opacity-70">
                Lifter type {String(n).padStart(2, '0')} / 10
              </span>
              <TypeMark signature={a.signature} size={48} color={ON_COLOR} />
            </div>
            <h1
              className="font-display mt-10 font-extrabold uppercase"
              style={{ fontSize: 'clamp(4rem, 16vw, 8.5rem)', lineHeight: 0.84 }}
            >
              {a.name}
            </h1>
            <p className="mt-5 text-[22px] font-semibold leading-snug md:text-[26px]">{a.tagline}</p>
          </div>

          <p className="mt-8 max-w-2xl text-[18px] leading-relaxed text-text2">{a.description}</p>

          <dl className="mt-8 grid max-w-2xl grid-cols-1 gap-6 border-t border-line pt-6 sm:grid-cols-2">
            <div>
              <dt className="eyebrow">Flex</dt>
              <dd className="mt-2 text-[17px] font-semibold text-text">{a.flex}</dd>
            </div>
            <div>
              <dt className="eyebrow">Flaw</dt>
              <dd className="mt-2 text-[17px] font-semibold text-text">{a.flaw}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="eyebrow">How you get it</dt>
              <dd className="mt-2 text-[16px] leading-relaxed text-text2">{a.earned}</dd>
            </div>
          </dl>

          <div className="mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-center">
            <button
              onClick={onStart}
              className="inline-flex h-[54px] items-center justify-center rounded-full bg-accent px-8 text-[16px] font-semibold text-ink hover:bg-accent-dim"
            >
              Am I {withArticle(a.name)}?
            </button>
            <p className="text-[14px] text-textmut">Two quick screens. Free, no signup.</p>
          </div>
        </div>

        <aside className="flex flex-col gap-6">
          <div>
            <p className="eyebrow mb-3">Example card</p>
            <FitWidth width={CARD_WIDTH}>
              <LandingCard id={id} />
            </FitWidth>
            <p className="mt-2 text-[12px] text-textmut">Sample numbers, not a real person.</p>
          </div>
          <div>
            <p className="eyebrow mb-3">Natural rival</p>
            <Link
              to={`/types/${typeSlug(rival.id)}`}
              className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-textmut"
            >
              <TypeMark signature={rival.signature} color={rival.color} size={28} />
              <span className="min-w-0 flex-1">
                <span className="font-display block text-[28px] font-extrabold uppercase leading-none text-text">{rival.name}</span>
                <span className="mt-1 block text-[13px] text-text2">{rival.tagline}</span>
              </span>
            </Link>
          </div>
        </aside>
      </section>

      <section className="mt-20" aria-labelledby="other">
        <h2 id="other" className="eyebrow">
          The other nine
        </h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {ARCHETYPE_SHOWCASE.filter((x) => x !== id).map((x) => {
            const t = ARCHETYPES[x];
            return (
              <li key={x}>
                <Link
                  to={`/types/${typeSlug(x)}`}
                  className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-[14px] font-semibold text-text2 transition-colors hover:border-textmut hover:text-text"
                >
                  <TypeMark signature={t.signature} size={14} color={t.color} />
                  {t.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </SiteShell>
  );
}
