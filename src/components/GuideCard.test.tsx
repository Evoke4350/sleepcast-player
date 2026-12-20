import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GuideCardView } from "./GuideCard";
import { GUIDE_CARDS } from "../lib/guide";

function render(index: number): HTMLElement {
  const el = document.createElement("div");
  el.innerHTML = renderToStaticMarkup(
    <GuideCardView today={{ card: GUIDE_CARDS[index], number: index + 1, fresh: true }} onPutAway={() => {}} />,
  );
  return el;
}

describe("GuideCardView", () => {
  it("an app card: its place, its words, one button to put it away, no link", () => {
    const el = render(0);
    expect(el.textContent).toContain("Daily guide · 1 of 10");
    expect(el.querySelector("h2")!.textContent).toBe(GUIDE_CARDS[0].title);
    expect(el.textContent).toContain(GUIDE_CARDS[0].body);
    const buttons = el.querySelectorAll("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute("aria-label")).toBe("Put today's card away");
    expect(el.querySelector("a")).toBeNull();
    expect(el.textContent).not.toContain("not medical advice");
  });

  it("a sleep card: says it is not medical advice, and its link opens elsewhere without a referrer", () => {
    const el = render(1);
    expect(el.textContent).toContain("General information, not medical advice.");
    const a = el.querySelector("a")!;
    expect(a.getAttribute("href")).toBe(GUIDE_CARDS[1].link!.href);
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toBe("noopener noreferrer");
  });
});
