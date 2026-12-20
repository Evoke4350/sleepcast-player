import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Group, ICONS, jumpToGroup, SectionChips, SETTINGS_SECTIONS, SettingRow } from "./SettingsParts";

function dom(html: string): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
}

describe("SettingRow", () => {
  const row = (checked: boolean) =>
    dom(renderToStaticMarkup(
      <SettingRow id="learn-timer" icon={ICONS.learn} title="Learn my timer" checked={checked} onChange={() => {}}>
        Sets the timer for you.
      </SettingRow>,
    ));

  it("is a switch named by its title and described by its line", () => {
    const el = row(true);
    const sw = el.querySelector('[role="switch"]')!;
    expect(sw.id).toBe("setting-learn-timer"); // the id the page has always used
    expect(sw.getAttribute("aria-checked")).toBe("true");
    expect(el.querySelector(`#${sw.getAttribute("aria-labelledby")}`)!.textContent).toBe("Learn my timer");
    expect(el.querySelector(`#${sw.getAttribute("aria-describedby")}`)!.textContent).toBe("Sets the timer for you.");
  });

  it("says when it is off, and its words are its label", () => {
    const el = row(false);
    expect(el.querySelector('[role="switch"]')!.getAttribute("aria-checked")).toBe("false");
    expect(el.querySelector("label")!.getAttribute("for")).toBe("setting-learn-timer");
  });
});

describe("Group", () => {
  it("is a region labelled by its heading, which can take focus", () => {
    const el = dom(renderToStaticMarkup(<Group id="timer" title="Sleep timer" hint="How long it plays.">rows</Group>));
    const section = el.querySelector("section")!;
    const heading = el.querySelector("h2")!;
    expect(section.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(heading.textContent).toBe("Sleep timer");
    expect(heading.getAttribute("tabindex")).toBe("-1");
    expect(el.textContent).toContain("How long it plays.");
  });
});

describe("SectionChips", () => {
  afterEach(() => { document.body.innerHTML = ""; });

  it("offers a chip for every section, inside a labelled nav", () => {
    const el = dom(renderToStaticMarkup(<SectionChips />));
    expect(el.querySelector("nav")!.getAttribute("aria-label")).toBe("Settings sections");
    expect([...el.querySelectorAll("button")].map((b) => b.textContent)).toEqual(SETTINGS_SECTIONS.map((s) => s.label));
  });

  it("every chip has a group to jump to", () => {
    document.body.innerHTML = renderToStaticMarkup(
      <>{SETTINGS_SECTIONS.map((s) => <Group key={s.id} id={s.id} title={s.label}>rows</Group>)}</>,
    );
    for (const s of SETTINGS_SECTIONS) {
      const heading = document.getElementById(`group-${s.id}`)!;
      heading.scrollIntoView = vi.fn(); // jsdom has none
      jumpToGroup(s.id);
      expect(heading.scrollIntoView).toHaveBeenCalled();
      expect(document.activeElement).toBe(heading);
    }
  });

  it("a section that isn't there is ignored", () => {
    expect(() => jumpToGroup("gone")).not.toThrow();
  });
});
