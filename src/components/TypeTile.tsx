import type { CSSProperties } from 'react';
import { ARCHETYPES, typeSlug, type ArchetypeId } from '../data/archetypes';
import { Link } from './Link';
import { TypeMark } from './brand';

/** One lifter type as a tile: mark in its colour, name, tagline. Links to its page. */
export function TypeTile({ id, compact = false, onClick }: { id: ArchetypeId; compact?: boolean; onClick?: () => void }) {
  const a = ARCHETYPES[id];
  return (
    <Link
      to={`/types/${typeSlug(id)}`}
      onClick={onClick}
      style={{ '--tc': a.color } as CSSProperties}
      className={
        'group flex h-full flex-col rounded-2xl border border-line bg-surface transition-colors hover:border-[var(--tc)] focus-visible:border-[var(--tc)] ' +
        (compact ? 'p-4' : 'p-5')
      }
    >
      <TypeMark signature={a.signature} color={a.color} size={compact ? 24 : 28} />
      <p className={'font-display mt-auto font-extrabold uppercase leading-[0.9] text-text ' + (compact ? 'pt-6 text-[28px]' : 'pt-8 text-[34px]')}>
        {a.name}
      </p>
      <p className="mt-2 text-[13px] leading-snug text-text2">{a.tagline}</p>
    </Link>
  );
}
