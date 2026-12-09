/**
 * CALIBER Lifter Types (Edit 2). The archetype is the headline of the card —
 * identity first, score second.
 *
 * Axes: UPPER vs LOWER (which group leads) × BALANCED vs PEAKED (how big the gap).
 * Taglines are the premium set from the changeset §3. Voice: short, declarative,
 * cold confidence — no setups, no punchlines, no emoji. Colors are tuned to pass
 * AA on --surface; icons are basic geometric glyphs (shape encodes the axis,
 * color carries the identity) so they render everywhere.
 *
 * Thresholds, colors and icons here are an editorial draft — tune freely.
 * There are deliberately NO rarity percentages: the old "Only 14% of lifters
 * are Powerbuilders" figures were invented, and a card built to be posted
 * shouldn't print made-up statistics. Add them back only from real data
 * (e.g. the archetype distribution in PostHog result_generated events).
 *
 * NO TYPE IS A LOSER. Every archetype must read as fun, cool, or aspirational —
 * something a person would happily claim and post. The imbalanced ones (Glass
 * Cannon, The Mule) are self-aware jokes, never mean; Prospect (the low-end
 * result most beginners get) is framed as pure upside, never "you're weak."
 * The identity is generous; the underlying numbers stay honest.
 */

export type ArchetypeId =
  | 'prospect'
  | 'powerbuilder'
  | 'mirror_athlete'
  | 'glass_cannon'
  | 'the_mule'
  | 'different_breed'
  | 'deadlift_demon'
  | 'squat_monster'
  | 'bench_boss'
  | 'press_machine';

export interface Archetype {
  id: ArchetypeId;
  name: string;
  /** Static axis label for the telemetry line (Prospect appends its lean). */
  telemetry: string;
  tagline: string;
  description: string;
  flex: string;
  flaw: string;
  rival: ArchetypeId;
  /** Flat plate colour: the card block and type page poster (text colour from onColor). */
  color: string;
  /** Legacy gradient end; now equal to color (blocks are flat). */
  deep: string;
  /** Readable on the black background: marks, bars, chips. */
  light: string;
  glow: number;
  icon: string;
  /** The type's mark: relative strength of [press, bench, squat, deadlift], 1–9.
   *  Drawn as four bars, so the icon is the shape of the type itself. */
  signature: [number, number, number, number];
  /** How the classifier awards this type, in plain words (mirrors classify.ts). */
  earned: string;
}

export const ARCHETYPES: Record<ArchetypeId, Archetype> = {
  prospect: {
    id: 'prospect',
    name: 'Prospect',
    telemetry: 'EARLY',
    tagline: 'Nothing but runway.',
    description:
      'Every strong lifter on this list started exactly here. What sets a Prospect apart isn’t the number today. It’s how much road is left, and you’ve got more of it than anyone. The foundation is being poured. The next year is the fun part.',
    flex: 'More upside than anyone in the room.',
    flaw: 'No PRs to brag about. Yet.',
    rival: 'different_breed',
    color: '#9A9FA4',
    deep: '#9A9FA4',
    light: '#C4C8CC',
    glow: 0.4,
    icon: '◇',
    signature: [2, 2, 2, 2],
    earned:
      'Your overall rank is under the 35th percentile. Every lifter on this list started here.',
  },
  powerbuilder: {
    id: 'powerbuilder',
    name: 'Powerbuilder',
    telemetry: 'BALANCED',
    tagline: 'No weak link.',
    description:
      "No glaring weakness, no inflated strength. Every lift was built in lockstep, and the balance is its own rare thing. Most people peak somewhere and stall. You just climb.",
    flex: 'Every lift pulls its weight.',
    flaw: 'Nothing loud enough to make people stare.',
    rival: 'glass_cannon',
    color: '#1E8A4C',
    deep: '#1E8A4C',
    light: '#4FC283',
    glow: 0.42,
    icon: '◆',
    signature: [5, 5, 5, 5],
    earned:
      "You're at the 35th percentile or higher, and your upper and lower body rank within 8 points of each other, or your legs and pull lead by less than 20. (Deadlifts naturally rank higher than presses, so that much lower lean is normal.)",
  },
  mirror_athlete: {
    id: 'mirror_athlete',
    name: 'Mirror Athlete',
    telemetry: 'UPPER-LEAN',
    tagline: 'Built top-down.',
    description:
      'Your upper body leads and your lower body follows close behind. Press and pull are ahead; the legs are catching up. Close the gap and you change categories.',
    flex: 'Presses that photograph well.',
    flaw: 'Your squat knows the truth.',
    rival: 'the_mule',
    color: '#E0518A',
    deep: '#E0518A',
    light: '#F08BB3',
    glow: 0.44,
    icon: '▲',
    signature: [6, 6, 4, 4],
    earned:
      'Your upper-body lifts rank 8 to 20 percentile points ahead of your lower body.',
  },
  glass_cannon: {
    id: 'glass_cannon',
    name: 'Glass Cannon',
    telemetry: 'UPPER-PEAKED',
    tagline: 'All press. No foundation.',
    description:
      'The upper body is genuinely impressive and the legs are an afterthought. Loud off the chest, quiet under the bar. The cannon is real. It just has no carriage.',
    flex: 'An upper body that ends arguments.',
    flaw: "Skipping legs isn't a personality.",
    rival: 'the_mule',
    color: '#3FB6D9',
    deep: '#3FB6D9',
    light: '#7FD0E8',
    glow: 0.5,
    icon: '▲',
    signature: [7, 8, 3, 3],
    earned:
      'Your upper-body lifts rank 20 or more percentile points ahead of your lower body.',
  },
  the_mule: {
    id: 'the_mule',
    name: 'The Mule',
    telemetry: 'LOWER-PEAKED',
    tagline: 'Pulls everything. Presses nothing.',
    description:
      'You pull everything and press nothing. The posterior chain is a machine; the bench is a formality. Unstoppable from the floor, forgettable overhead.',
    flex: "A deadlift that doesn't care how heavy.",
    flaw: 'Overhead, you disappear.',
    rival: 'glass_cannon',
    color: '#E5641F',
    deep: '#E5641F',
    light: '#F2915A',
    glow: 0.5,
    icon: '▼',
    signature: [3, 3, 7, 8],
    earned:
      'Your lower-body lifts rank 20 or more percentile points ahead of your upper body.',
  },
  different_breed: {
    id: 'different_breed',
    name: 'Different Breed',
    telemetry: 'BALANCED · ELITE',
    tagline: 'Strong everywhere. Quietly unfair.',
    description:
      'Strong everywhere, weak nowhere. Upper body and lower body both elite, none of it luck. This is the hardest type to earn, and it never happens by accident.',
    flex: 'No angle of attack works.',
    flaw: 'Nothing left to fix is its own problem.',
    rival: 'powerbuilder',
    color: '#E9E8E3',
    deep: '#E9E8E3',
    light: '#F2F1ED',
    glow: 0.62,
    icon: '★',
    signature: [9, 9, 9, 9],
    earned:
      'Your compound lifts average the 88th percentile or higher, with upper and lower body within 18 points of each other.',
  },
  deadlift_demon: {
    id: 'deadlift_demon',
    name: 'Deadlift Demon',
    telemetry: 'DEADLIFT-PEAKED',
    tagline: 'The bar bends first.',
    description:
      'One lift towers over the rest, and it is the one that matters most. The bar bends before you do. Whatever else you skip, the pull is a weapon.',
    flex: 'A deadlift in a tier of its own.',
    flaw: 'The rest is just bodyguards.',
    rival: 'bench_boss',
    color: '#D7262E',
    deep: '#D7262E',
    light: '#F0656B',
    glow: 0.54,
    icon: '▼',
    signature: [4, 4, 4, 9],
    earned:
      'Your deadlift is at the 65th percentile or higher and beats your next-best lift by 25+ points. Needs 3 or more compound lifts.',
  },
  squat_monster: {
    id: 'squat_monster',
    name: 'Squat Monster',
    telemetry: 'SQUAT-PEAKED',
    tagline: 'Moves the most weight. Quietly.',
    description:
      'You move the most weight in the room and rarely mention it. The squat is a freak outlier; everything else is supporting cast. Brutally strong from the bottom.',
    flex: 'A squat that warps the bar.',
    flaw: 'Your upper body is a rumor.',
    rival: 'press_machine',
    color: '#F0C02F',
    deep: '#F0C02F',
    light: '#F0C02F',
    glow: 0.54,
    icon: '▼',
    signature: [4, 4, 9, 4],
    earned:
      'Your back squat is at the 65th percentile or higher and beats your next-best lift by 25+ points. Needs 3 or more compound lifts.',
  },
  bench_boss: {
    id: 'bench_boss',
    name: 'Bench Boss',
    telemetry: 'BENCH-PEAKED',
    tagline: 'Mondays belong to you.',
    description:
      'The bench is yours and everyone knows it. One lift sits far above the rest, and it is the one people ask about first. Mondays belong to you.',
    flex: 'A bench that opens doors.',
    flaw: 'Leg day remains theoretical.',
    rival: 'deadlift_demon',
    color: '#1D4FC4',
    deep: '#1D4FC4',
    light: '#7096EE',
    glow: 0.52,
    icon: '▲',
    signature: [4, 9, 4, 4],
    earned:
      'Your bench press is at the 65th percentile or higher and beats your next-best lift by 25+ points. Needs 3 or more compound lifts.',
  },
  press_machine: {
    id: 'press_machine',
    name: 'Press Machine',
    telemetry: 'PRESS-PEAKED',
    tagline: 'Overhead, unbothered.',
    description:
      'Overhead, unbothered. The strict press is your standout: the hardest upper lift to fake, and you made it a specialty. Shoulders like a hydraulic.',
    flex: "An overhead press that shouldn't be legal.",
    flaw: 'Everything below the shoulders is negotiable.',
    rival: 'squat_monster',
    color: '#6E3FD0',
    deep: '#6E3FD0',
    light: '#A98CF0',
    glow: 0.52,
    icon: '▲',
    signature: [9, 4, 4, 4],
    earned:
      'Your overhead press is at the 65th percentile or higher and beats your next-best lift by 25+ points. Needs 3 or more compound lifts.',
  },
};

/** Order used for the landing-page teaser chips (rare/standout first). */
export const ARCHETYPE_SHOWCASE: ArchetypeId[] = [
  'glass_cannon',
  'the_mule',
  'different_breed',
  'deadlift_demon',
  'powerbuilder',
  'mirror_athlete',
  'squat_monster',
  'bench_boss',
  'press_machine',
  'prospect',
];

export const getArchetype = (id: ArchetypeId): Archetype => ARCHETYPES[id];

/** "a Powerbuilder" / "The Mule" — for sentences ("I'm …", "They're …"). */
export function withArticle(name: string, capital = false): string {
  if (/^the /i.test(name)) return capital ? name : name.replace(/^The /, 'the ');
  const art = /^[aeiou]/i.test(name) ? 'an' : 'a';
  return `${capital ? art[0].toUpperCase() + art.slice(1) : art} ${name}`;
}

/** URL slug for a type page: "glass_cannon" → "glass-cannon". */
export const typeSlug = (id: ArchetypeId): string => id.replace(/_/g, '-');

/** Reverse of typeSlug, or null for an unknown slug. */
export function typeFromSlug(slug: string): ArchetypeId | null {
  const id = slug.toLowerCase().replace(/-/g, '_');
  return id in ARCHETYPES ? (id as ArchetypeId) : null;
}
