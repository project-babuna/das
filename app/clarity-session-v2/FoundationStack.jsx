"use client";

import { useEffect, useRef } from "react";
import styles from "./page.module.css";

export default function FoundationStack({ children }) {
  const stackRef = useRef(null);

  useEffect(() => {
    const stack = stackRef.current;
    const cards = [...stack.querySelectorAll("[data-pillar]")];
    const anchors = [...stack.querySelectorAll("[data-stack-anchor]")];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let disposed = false;
    let tops = [];
    let progress = [];

    const update = () => {
      frame = 0;
      if (reducedMotion.matches) return;
      const positions = anchors.map(anchor => anchor.getBoundingClientRect().top);
      cards.forEach((card, index) => {
        const nextTop = positions[index + 1];
        const value = nextTop === undefined ? 0 : Math.max(0, Math.min(1,
          (window.innerHeight - nextTop) / (window.innerHeight - tops[index])
        ));
        if (Math.abs(value - (progress[index] ?? -1)) < 0.001) return;
        card.style.setProperty("--stack-progress", value.toFixed(4));
        progress[index] = value;
      });
    };

    const schedule = () => {
      if (!frame && !disposed) frame = requestAnimationFrame(update);
    };

    const measure = () => {
      if (disposed) return;
      const headerHeight = document.querySelector(".site-header")?.offsetHeight ?? 78;
      const heights = cards.map(card => card.offsetHeight);
      // Tall cards finish scrolling their content before they join the stack.
      tops = heights.map((height, index) => Math.min(
        headerHeight + 20 + Math.min(index, 3) * 6,
        window.innerHeight - height - 24
      ));
      cards.forEach((card, index) => card.style.setProperty("--stack-top", `${tops[index]}px`));
      schedule();
    };

    const onMotionChange = () => {
      progress = [];
      cards.forEach(card => card.style.removeProperty("--stack-progress"));
      measure();
    };

    const onFocus = event => {
      const card = event.target.closest("[data-pillar]");
      const index = cards.indexOf(card);
      const nextAnchor = anchors[index + 1];
      if (index < 0 || !nextAnchor || reducedMotion.matches) return;
      if (event.target.getBoundingClientRect().bottom > nextAnchor.getBoundingClientRect().top) {
        anchors[index].scrollIntoView({ block: "start", behavior: "instant" });
      }
    };

    const observer = new ResizeObserver(measure);
    cards.forEach(card => observer.observe(card));
    stack.dataset.stackReady = "true";
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", measure);
    reducedMotion.addEventListener("change", onMotionChange);
    stack.addEventListener("focusin", onFocus);
    document.fonts.ready.then(() => measure());

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", measure);
      reducedMotion.removeEventListener("change", onMotionChange);
      stack.removeEventListener("focusin", onFocus);
      delete stack.dataset.stackReady;
      cards.forEach(card => {
        card.style.removeProperty("--stack-top");
        card.style.removeProperty("--stack-progress");
      });
    };
  }, []);

  return <div ref={stackRef} className={`container ${styles.stack}`}>{children}</div>;
}
