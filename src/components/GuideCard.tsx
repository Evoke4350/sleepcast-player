// Today's card of the daily guide (lib/guide.ts), on the Sleep screen.
// Something to read, never something to answer: the only button puts it away.
import type { GuideToday } from "../lib/guide";
import { GUIDE_CARDS } from "../lib/guide";

export function GuideCardView({ today, onPutAway }: { today: GuideToday; onPutAway: () => void }) {
  const { card, number } = today;
  return (
    <section aria-label="Daily guide" className="rounded-2xl bg-[var(--surface)] p-4 ring-1 ring-[var(--line)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent-text)]">
          Daily guide · {number} of {GUIDE_CARDS.length}
        </p>
        <button
          type="button"
          onClick={onPutAway}
          aria-label="Put today's card away"
          className="relative -mr-1 -mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[var(--ink-3)] before:absolute before:-inset-2 before:content-[''] hover:bg-[var(--raised)]"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="h-4 w-4" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <h2 className="mt-1 font-semibold leading-snug text-[var(--ink)]">{card.title}</h2>
      <p className="mt-1 text-sm leading-relaxed text-[var(--ink-2)]">{card.body}</p>
      {card.link && (
        <a
          href={card.link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block text-[13px] font-semibold text-[var(--ink)] underline decoration-[var(--line)] underline-offset-4"
        >
          {card.link.label}
        </a>
      )}
      {card.kind === "sleep" && (
        <p className="mt-2 text-xs text-[var(--ink-4)]">General information, not medical advice.</p>
      )}
    </section>
  );
}
