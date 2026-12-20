import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TabBar, TABS } from "./TabBar";

describe("TabBar", () => {
  it("offers Podcasts, Sleep and Settings, and no Rest tab", () => {
    expect(TABS.map((t) => t.id)).toEqual(["podcasts", "sleep", "settings"]);
    const html = renderToStaticMarkup(<TabBar tab="sleep" onTab={() => {}} />);
    expect(html.match(/<button/g)).toHaveLength(3);
    expect(html).not.toMatch(/>Rest</);
  });

  it("marks the current tab", () => {
    const html = renderToStaticMarkup(<TabBar tab="settings" onTab={() => {}} />);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });
});
