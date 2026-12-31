"use client";

import { useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

type MotionOptions = {
  root: RefObject<HTMLDivElement | null>;
  feature: string;
  showcase: string;
  comparisonOpen: boolean;
};

/**
 * Subtle editorial motion (UI/UX Pro Max — Subtle tier):
 * - Small vertical reveal offsets (12–16px), power2.out easing, once-only scroll triggers.
 * - Zero infinite decorative loops, zero gimmicky bounces, zero 3D tilt jitter.
 * - Full prefers-reduced-motion support with static final state and clean StrictMode teardown.
 */
export function useMarketingMotion({
  root,
  feature,
  showcase,
  comparisonOpen,
}: MotionOptions) {
  useLayoutEffect(() => {
    const page = root.current;
    if (!page) return;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    let disposed = false;

    media.add(
      {
        motion: "(prefers-reduced-motion: no-preference)",
        reduced: "(prefers-reduced-motion: reduce)",
        desktop: "(min-width: 821px)",
      },
      (context) => {
        const { reduced, desktop } = context.conditions!;
        const select = gsap.utils.selector(page);

        if (reduced) {
          gsap.set(select(".site-progress-bar"), { scaleX: 1 });
          return;
        }

        const distance = desktop ? 16 : 10;

        // Calm above-the-fold hero entrance
        gsap
          .timeline({
            defaults: {
              duration: 0.48,
              ease: "power2.out",
              clearProps: "opacity,transform",
            },
          })
          .from(select(".hero-copy > *"), { opacity: 0, y: distance, stagger: 0.05 })
          .from(select(".hero-visual"), { opacity: 0, y: distance, duration: 0.56 }, 0.1);

        // Top scroll progress bar (transform scaleX only)
        gsap.fromTo(
          select(".site-progress-bar"),
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: "none",
            scrollTrigger: {
              trigger: page,
              start: "top top",
              end: "bottom bottom",
              scrub: true,
            },
          },
        );

        // Subtle, once-only reveals for below-the-fold sections
        const revealElements = select("[data-reveal]") as HTMLElement[];
        revealElements.forEach((element) => {
          if (element.getBoundingClientRect().bottom < 0) return;
          gsap.from(element, {
            opacity: 0,
            y: distance,
            duration: 0.42,
            ease: "power2.out",
            clearProps: "opacity,transform",
            scrollTrigger: {
              trigger: element,
              start: "top 90%",
              once: true,
            },
          });
        });

        // Keyboard focus must never land on an invisible reveal target
        const revealFocus = (event: FocusEvent) => {
          const target =
            event.target instanceof Element
              ? event.target.closest<HTMLElement>("[data-reveal]")
              : null;
          if (!target) return;
          gsap.getTweensOf(target).forEach((tween) => tween.progress(1));
        };
        page.addEventListener("focusin", revealFocus);

        return () => {
          page.removeEventListener("focusin", revealFocus);
        };
      },
      page,
    );

    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    let previousHeight = page.offsetHeight;
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(() => {
            if (page.offsetHeight === previousHeight) return;
            previousHeight = page.offsetHeight;
            clearTimeout(refreshTimer);
            refreshTimer = setTimeout(() => {
              if (!disposed) ScrollTrigger.refresh();
            }, 120);
          });
    resizeObserver?.observe(page);
    void document.fonts?.ready.then(() => {
      if (!disposed) ScrollTrigger.refresh();
    });

    return () => {
      disposed = true;
      clearTimeout(refreshTimer);
      resizeObserver?.disconnect();
      media.revert();
    };
  }, [root]);

  // Subtle panel swap on feature tab change
  useLayoutEffect(() => {
    const page = root.current;
    if (!page) return;
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const select = gsap.utils.selector(page);
        gsap.from(select(".lp-feature-stage .panel-swap"), {
          opacity: 0,
          y: 8,
          duration: 0.28,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "opacity,transform",
        });
      },
      page,
    );
    ScrollTrigger.refresh();
    return () => media.revert();
  }, [root, feature]);

  // Subtle image swap on showcase tab change
  useLayoutEffect(() => {
    const page = root.current;
    if (!page) return;
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference)",
      () => {
        const select = gsap.utils.selector(page);
        gsap.from(select(".showcase-frame .product-shot"), {
          opacity: 0,
          y: 8,
          duration: 0.28,
          ease: "power2.out",
          clearProps: "opacity,transform",
        });
      },
      page,
    );
    ScrollTrigger.refresh();
    return () => media.revert();
  }, [root, showcase]);

  // Refresh ScrollTrigger when mobile pricing comparison expands/collapses
  useLayoutEffect(() => {
    const page = root.current;
    if (!page) return;
    ScrollTrigger.refresh();
  }, [root, comparisonOpen]);
}
