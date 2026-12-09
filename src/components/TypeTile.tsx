import { ARCHETYPES, typeSlug, type ArchetypeId } from '../data/archetypes';
import { Link } from './Link';
import { TypeMark, typeBlock } from './brand';

/** One lifter type as a flat plate-colour tile: mark, name, tagline. Links to its page. */
export function TypeTile({ id, compact = false, onClick }: { id: ArchetypeId; compact?: boolean; onClick?: () => void }) {
  const a = ARCHETYPES[id];
  return (
    <Link
      to={`/types/${typeSlug(id)}`}
      onClick={onClick}
      style={typeBlock(a.color, a.deep)}
      className={
        'group flex h-full flex-col rounded-md transition-[filter,transform] duration-150 hover:brightness-105 active:translate-y-px ' +
        (compact ? 'p-4' : 'p-5')
      }
    >
      <TypeMark signature={a.signature} color="currentColor" size={compact ? 22 : 26} style={{ opacity: 0.92 }} />
      <p className={'font-display mt-auto ' + (compact ? 'pt-7' : 'pt-9')} style={{ fontSize: tileSize(a.name, compact) }}>
        {a.name}
      </p>
      <p className="mt-1.5 text-[13px] leading-snug" style={{ opacity: 0.82 }}>
        {a.tagline}
      </p>
    </Link>
  );
}

/** Condensed caps run ~0.45em a letter: keep the longest word inside the tile. */
function tileSize(name: string, compact: boolean): number {
  const longest = Math.max(...name.split(' ').map((w) => w.length));
  const base = compact ? 30 : 34;
  return longest >= 12 ? base - 11 : longest >= 9 ? base - 5 : base;
}
