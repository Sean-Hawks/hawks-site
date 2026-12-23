import { createContext } from "react";

// Reading routes render plain text and photos, including shared galleries and footers.
export const PlainReading = createContext(false);

// The first tap previews a linked image. A second tap follows its link.
// Keyboard activation and modified clicks always keep their native behavior.
export function bindReveal(frame: HTMLElement) {
  const link = frame.closest("a,button");
  const events = new AbortController();
  const { signal } = events;
  let touch = false;
  function show(e?: MouseEvent) {
    if (frame.dataset.revealed) return;
    const box = frame.getBoundingClientRect();
    const x = e ? (e.clientX - box.left) / box.width : 0.5;
    const y = e ? (e.clientY - box.top) / box.height : 0.5;
    frame.style.setProperty("--origin", x * 100 + "% " + y * 100 + "%");
    frame.dataset.revealed = "true";
  }
  function reset() {
    delete frame.dataset.revealed;
    touch = false;
  }
  frame.addEventListener(
    "pointerenter",
    (e) => {
      if (e.pointerType === "mouse") show(e);
    },
    { signal },
  );
  frame.addEventListener(
    "pointerleave",
    (e) => {
      if (e.pointerType === "mouse" && !link?.matches(":focus-visible")) reset();
    },
    { signal },
  );
  frame.addEventListener(
    "pointerdown",
    (e) => {
      touch = e.pointerType !== "mouse";
    },
    { signal },
  );
  frame.addEventListener(
    "click",
    (e) => {
      if (
        link?.tagName === "BUTTON" ||
        !touch ||
        e.detail === 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        !frame.hasAttribute("data-ink")
      )
        return;
      if (frame.dataset.revealed) {
        if (!link) reset();
      } else {
        e.preventDefault();
        show(e);
      }
    },
    { signal },
  );
  link?.addEventListener(
    "focus",
    () => {
      if (link.matches(":focus-visible")) show();
    },
    { signal },
  );
  link?.addEventListener("blur", reset, { signal });
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (touch && !frame.contains(e.target as Node)) reset();
    },
    { signal },
  );
  return () => {
    events.abort();
    reset();
    delete frame.dataset.ink;
  };
}
