import { ARCHETYPES, typeSlug, type ArchetypeId } from '../data/archetypes';
import { Link } from './Link';
import { ON_COLOR, TypeMark, typeBlock } from './brand';

/** One lifter type as a jewel-tone tile: mark, name, tagline. Links to its page. */
export function TypeTile({ id, compact = false, onClick }: { id: ArchetypeId; compact?: boolean; onClick?: () => void }) {
  const a = ARCHETYPES[id];
  return (
    <Link
      to={`/types/${typeSlug(id)}`}
      onClick={onClick}
      style={typeBlock(a.color, a.deep)}
      className={
        'group flex h-full flex-col rounded-2xl transition-[filter,transform] duration-200 hover:brightness-110 active:translate-y-px ' +
        (compact ? 'p-4' : 'p-5')
      }
    >
      <TypeMark signature={a.signature} color={ON_COLOR} size={compact ? 22 : 26} style={{ opacity: 0.92 }} />
      <p className={'font-display mt-auto font-semibold leading-[1.02] ' + (compact ? 'pt-7 text-[21px]' : 'pt-9 text-[24px]')}>
        {a.name}
      </p>
      <p className="mt-1.5 text-[13px] leading-snug" style={{ color: 'rgba(244,240,232,0.78)' }}>
        {a.tagline}
      </p>
    </Link>
  );
}
