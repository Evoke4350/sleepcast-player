// The pieces the Settings page is built from (SleepSetup renders the page
// itself, which reads its state): groups, rows, the switch, the section
// chips. Kept apart so they can be rendered on their own in tests.
import type { ReactNode } from "react";

/** A settings group: a heading and a line on what it covers, over a card of
 *  rows, as on a phone's own settings screen. The heading takes focus when a
 *  section chip jumps to it. */
export function Group({ id, title, hint, children, padded = false }: { id: string; title: string; hint?: ReactNode; children: ReactNode; padded?: boolean }) {
  return (
    <section aria-labelledby={`group-${id}`} className="space-y-2.5">
      <div className="px-1">
        <h2 id={`group-${id}`} tabIndex={-1} className="scroll-mt-4 text-lg font-bold tracking-tight text-[var(--ink)] md:scroll-mt-20">{title}</h2>
        {hint && <p className="mt-0.5 text-[13px] leading-snug text-[var(--ink-3)]">{hint}</p>}
      </div>
      <div className={`rounded-2xl bg-[var(--surface)] ring-1 ring-[var(--line)] ${padded ? "flex flex-col gap-3.5 p-4" : "divide-y divide-[var(--line)] px-4"}`}>{children}</div>
    </section>
  );
}

/** A row's icon: a small tile, so the rows scan by shape before words. */
export function RowIcon({ d }: { d: string }) {
  return (
    <span aria-hidden="true" className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--raised)] text-[var(--accent-text)]">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]"><path d={d} /></svg>
    </span>
  );
}

export const ICONS = {
  favor: "M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5",
  learn: "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1",
  custom: "M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9",
  saveAhead: "M12 4v11M7 10l5 5 5-5M5 20h14",
  storage: "M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3",
  appearance: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 3v18M12 7h4M12 11h5M12 15h4",
  privacy: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  guide: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6",
};

/** The words of a row: its title, and a line on what it does. */
export function RowText({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <>
      <span id={`${id}-title`} className="block font-semibold text-[var(--ink)]">{title}</span>
      {children && <span id={`${id}-about`} className="block text-[13px] leading-snug text-[var(--ink-3)]">{children}</span>}
    </>
  );
}

/** One on/off setting: a title, a line on what it does, and its switch. The
 *  switch is named by the title alone and described by the line, so it is
 *  read as "Learn my timer, switch, on", then what it does. Tapping the
 *  words works too. */
export function SettingRow({ id, title, icon, checked, disabled = false, onChange, children }: {
  id: string; title: string; icon: string; checked: boolean; disabled?: boolean; onChange: (on: boolean) => void; children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-3.5">
      <RowIcon d={icon} />
      <label htmlFor={`setting-${id}`} className="min-w-0 flex-1 cursor-pointer space-y-0.5">
        <RowText id={`setting-${id}`} title={title}>{children}</RowText>
      </label>
      <button
        id={`setting-${id}`}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`setting-${id}-title`}
        aria-describedby={`setting-${id}-about`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        // The track is 28px tall; the ::before stretches what can be tapped
        // to 44px without moving anything.
        className={`relative mt-0.5 h-7 w-12 shrink-0 rounded-full transition-colors before:absolute before:-inset-2 before:content-[''] disabled:opacity-40 motion-reduce:transition-none ${checked ? "bg-[var(--accent)]" : "bg-[var(--raised)] ring-1 ring-inset ring-[var(--control)]"}`}
      >
        <span className={`absolute left-[3px] top-[3px] h-[22px] w-[22px] rounded-full shadow transition-transform motion-reduce:transition-none ${checked ? "translate-x-5 bg-white" : "bg-[var(--control)]"}`} />
      </button>
    </div>
  );
}

/** The page's sections, in the order a phone shows them. */
export const SETTINGS_SECTIONS = [
  { id: "timer", label: "Timer" },
  { id: "shuffle", label: "Shuffle" },
  { id: "playback", label: "Offline" },
  { id: "hidden", label: "Hidden" },
  { id: "history", label: "Your data" },
  { id: "watch", label: "Watch" },
  { id: "about", label: "About" },
] as const;

/** Bring a group to the top and put focus on its heading, so a keyboard or a
 *  screen reader carries on from there. No glide for someone who asked for
 *  less motion. */
export function jumpToGroup(id: string) {
  const heading = document.getElementById(`group-${id}`);
  if (!heading) return;
  const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  heading.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
  heading.focus({ preventScroll: true });
}

/** Chips to each section, on a phone, where the page is one long column
 *  (a wide screen shows it in two and needs none). */
export function SectionChips({ onJump = jumpToGroup }: { onJump?: (id: string) => void }) {
  return (
    <nav aria-label="Settings sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0 lg:hidden">
      {SETTINGS_SECTIONS.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => onJump(s.id)}
          className="shrink-0 rounded-full bg-[var(--raised)] px-4 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--line)]"
        >
          {s.label}
        </button>
      ))}
    </nav>
  );
}
