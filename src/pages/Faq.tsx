import { useEffect, type ReactNode } from 'react';
import { SiteShell } from '../components/SiteShell';
import { Link } from '../components/Link';
import { trackEvent } from '../lib/analytics';
import { MAX_REPS } from '../state/quizReducer';

/**
 * /faq: plain answers to what people ask about Caliber. Each answer has a
 * plain-text twin (`text`) for the FAQPage structured data, so search engines
 * read exactly what the page shows. Facts here mirror scoring.ts, classify.ts
 * and standards.ts; site.test.ts checks the numbers that could drift.
 */

export interface Faq {
  id: string;
  q: string;
  /** Plain text for structured data (no markup). */
  text: string;
  /** What the page shows; defaults to `text`. */
  body?: ReactNode;
}

const linkCls = 'font-semibold text-text underline underline-offset-4 decoration-line hover:decoration-text';

export const FAQ_GROUPS: { title: string; items: Faq[] }[] = [
  {
    title: 'Your score',
    items: [
      {
        id: 'how-scored',
        q: 'How is my Strength Score calculated?',
        text:
          'Each set you enter becomes an estimated one-rep max. We divide it by your bodyweight, adjust it for your age, and place it on strength standards for your sex to get a percentile for that lift. Your headline rank is the average percentile across your ranked lifts, and the Strength Score is that percentile times ten, from 0 to 1000. A score of 720 means you rank at the 72nd percentile, stronger than about 72% of the group you are compared with.',
      },
      {
        id: 'standards',
        q: 'Where do the strength standards come from?',
        text:
          'From public strength standards built from millions of lifts logged by gym-goers, with separate tables for men and women and for each bodyweight. The tier names match what those standards use: Novice from the 20th percentile, Intermediate from the 50th, Advanced from the 80th and Elite from the 95th. World Class, the 99th percentile and up, is our own top tier. Lifts without a solid public standard can be logged on your card but are not ranked.',
      },
      {
        id: 'compared-with',
        q: 'Who am I being compared with?',
        text:
          'By default, people who lift: the gym-goers who log their training. On your result you can switch to Everyone, which ranks you against the general population and is easier, or Serious, which raises the bar by 15% for people who train seriously.',
      },
      {
        id: 'age-bodyweight',
        q: 'How do age and bodyweight change my rank?',
        text:
          'Everything is ranked relative to bodyweight, so a 60 kg lifter and a 110 kg lifter are judged fairly against people their size. Outside the peak years of 24 to 34 you get a gentle age adjustment toward peak-age strength: a 16-year-old gets about 12%, a 45-year-old about 2% and a 70-year-old about 12%. Between 24 and 34 there is no adjustment.',
      },
      {
        id: 'is-my-bench-good',
        q: 'Is my bench (or squat, or deadlift) good?',
        text:
          'Check one lift on its own on the standards pages: enter a recent hard set and see your percentile and the numbers for every level at your bodyweight. There are pages for the bench press, squat, deadlift and overhead press, and a 1,000 lb club check for your total.',
        body: (
          <>
            Check one lift on its own: enter a recent hard set and see your percentile and the numbers for every level at
            your bodyweight. Try the <Link to="/standards/bench" className={linkCls}>bench</Link>,{' '}
            <Link to="/standards/squat" className={linkCls}>squat</Link>,{' '}
            <Link to="/standards/deadlift" className={linkCls}>deadlift</Link> or{' '}
            <Link to="/standards/overhead-press" className={linkCls}>overhead press</Link>, or see if you're in the{' '}
            <Link to="/standards/1000-lb-club" className={linkCls}>1,000 lb club</Link>.
          </>
        ),
      },
    ],
  },
  {
    title: 'Entering your lifts',
    items: [
      {
        id: 'estimated-max',
        q: 'Do I need to know my one-rep max?',
        text: `No. Enter the weight and reps from a recent hard set and we estimate your max with the Epley formula: weight times one plus reps divided by 30. Sets of 1 to 5 reps give the most accurate read. Reps are capped at ${MAX_REPS}, because past that an estimate stops meaning much.`,
      },
      {
        id: 'kg-lb',
        q: 'Can I use kg or lb?',
        text:
          'Either. Pick kg or lb when you enter your bodyweight, and your lifts use the same unit. All the math runs in kilograms behind the scenes, so the result is the same whichever you choose, and a shared card shows numbers in the unit its owner used.',
      },
      {
        id: 'machines',
        q: 'Do machine and dumbbell lifts count?',
        text:
          'Yes. There are over 60 lifts to choose from, and every ranked lift, machine, cable, dumbbell or barbell, counts equally toward your Strength Score. For dumbbell lifts, enter the weight of one dumbbell. For weighted pull-ups and dips, enter only the weight you add on top of your bodyweight.',
      },
      {
        id: 'which-lifts',
        q: 'Which lifts should I enter?',
        text:
          'Bench, squat and deadlift are preloaded because they are the most widely measured, but you can swap any of them. For a lifter type you need at least one upper-body and one lower-body compound lift. Adding more gives a fuller picture; adding a lift you are weak at will lower your average, which is the honest result.',
      },
    ],
  },
  {
    title: 'Your lifter type',
    items: [
      {
        id: 'how-typed',
        q: 'How do you pick my lifter type?',
        text:
          'Only compound lifts decide your type; curls and raises are ranked but never change it. We compare how your upper-body lifts rank with your lower-body lifts. If one of your bench, squat, deadlift or overhead press stands 25 points or more above your next best lift, you are that lift’s specialist. If your compound lifts average the 88th percentile and are balanced, you are a Different Breed. Under the 35th percentile you are a Prospect. Otherwise your type comes from which half of your body leads, and by how much.',
        body: (
          <>
            Only compound lifts decide your type; curls and raises are ranked but never change it. We compare how your
            upper-body lifts rank with your lower-body lifts. If your bench, squat, deadlift or overhead press stands 25
            points or more above your next best lift, you're that lift's specialist. If your compound lifts average the
            88th percentile and are balanced, you're a Different Breed. Under the 35th percentile you're a Prospect.
            Otherwise your type comes from which half of your body leads, and by how much.{' '}
            <Link to="/types" className={linkCls}>See all ten types</Link> and exactly how each is earned.
          </>
        ),
      },
      {
        id: 'deadlift-higher',
        q: 'Why does my deadlift rank higher than my bench?',
        text:
          'It does for most people. Against the standards, an ordinary lifter’s deadlift usually ranks well above their bench: an 80 kg man with a 100 kg bench, 140 kg squat and 180 kg deadlift ranks around the 52nd, 60th and 75th percentiles. That is why a small lead for your legs still counts as a Powerbuilder, and you only become The Mule when your lower body leads by 20 points or more.',
      },
      {
        id: 'barbell-vs-machine-type',
        q: 'Why didn’t my leg press change my type?',
        text:
          'When you enter a barbell lift for one half of your body, such as a squat or deadlift for your legs, the barbell lifts set that half’s rank for your type. Machine and dumbbell lifts for the same half still count fully in your Strength Score; they just don’t tip your type. If you only use machines, your machines decide it.',
      },
      {
        id: 'type-changed',
        q: 'Why did my type change?',
        text:
          'Usually because your numbers moved: a few kilos on one lift can push you across a line. Every card and link is worked out again from your lifts each time it opens, so when we fix the scoring, older cards update too. Your profile shows which lift would take you to the next type.',
      },
    ],
  },
  {
    title: 'Account and privacy',
    items: [
      {
        id: 'account',
        q: 'Do I need an account?',
        text:
          'No. Getting your type, sharing your card, Wrapped and the standards checks all work without signing up. Your cards are saved in this browser so your profile and progress work straight away. An optional account, when it is available, keeps your cards across devices.',
      },
      {
        id: 'privacy',
        q: 'What happens to my numbers?',
        text:
          'Your lifts, bodyweight and age live in your result link and in this browser’s storage. Anyone you send a link to can see the numbers in it, so share the card image if you’d rather not. We use anonymous analytics to see which pages and buttons get used, which can include the page address and your type and score, but never your name or email. You can clear your saved cards from your profile at any time.',
      },
      {
        id: 'cost',
        q: 'Is Caliber free?',
        text: 'Yes. There is no paywall, no subscription and no ads.',
      },
    ],
  },
];

export const FAQ_ITEMS: Faq[] = FAQ_GROUPS.flatMap((g) => g.items);

/** schema.org FAQPage, so search results can show these answers. */
export function faqJsonLd(): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.text },
    })),
  });
}

export function FaqPage({ onStart }: { onStart: () => void }) {
  useEffect(() => {
    const el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = 'faq-jsonld';
    el.textContent = faqJsonLd();
    document.head.appendChild(el);
    // Jump to a linked question (/faq#kg-lb) once it has rendered.
    if (window.location.hash) {
      const target = document.getElementById(window.location.hash.slice(1));
      if (target instanceof HTMLDetailsElement) {
        target.open = true;
        target.scrollIntoView();
      }
    }
    return () => el.remove();
  }, []);

  return (
    <SiteShell tab={null}>
      <section className="pt-10 md:pt-16">
        <p className="eyebrow">Questions</p>
        <h1 className="font-display mt-3 text-[48px] font-semibold leading-[0.98] text-text md:text-[63px]">
          How Caliber works
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-text2">
          How your score and type are worked out, what the numbers are based on, and what happens to them.
        </p>
      </section>

      {FAQ_GROUPS.map((g) => (
        <section key={g.title} className="mt-10" aria-labelledby={`faq-${g.title}`}>
          <h2 id={`faq-${g.title}`} className="font-display text-[26px] font-semibold leading-none text-text">
            {g.title}
          </h2>
          <div className="mt-3 border-t border-line">
            {g.items.map((f) => (
              <details
                key={f.id}
                id={f.id}
                className="group border-b border-line"
                onToggle={(e) => {
                  if ((e.currentTarget as HTMLDetailsElement).open) trackEvent('faq_opened', { question: f.id });
                }}
              >
                <summary className="flex cursor-pointer list-none items-start gap-3 py-4 text-[16px] font-semibold leading-snug text-text [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">{f.q}</span>
                  <span aria-hidden className="font-mono mt-0.5 text-[16px] text-textmut transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="-mt-1 pb-5 text-[15px] leading-relaxed text-text2">{f.body ?? f.text}</p>
              </details>
            ))}
          </div>
        </section>
      ))}

      <section className="mt-12 rounded-md border border-line bg-surface p-5">
        <p className="font-display text-[26px] font-semibold leading-none text-text">See it for yourself</p>
        <p className="mt-2 text-[15px] text-text2">Two quick screens, no signup.</p>
        <button onClick={onStart} className="btn-gold mt-4 inline-flex h-12 items-center rounded-sm px-6 font-semibold">
          Get my type
        </button>
      </section>
    </SiteShell>
  );
}
