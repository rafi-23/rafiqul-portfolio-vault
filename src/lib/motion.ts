/**
 * Shared Framer Motion variants, sourced from the motion tokens recorded in
 * `profileData.designTokens.motion` so the editorial "restrained, no
 * bounce" motion language is defined once and reused everywhere.
 */

import type { Transition, Variants } from "framer-motion";
import { profileData } from "@/data/profileData";

/** The exact easing names Framer Motion's JS-driven animations accept. */
type MotionEasingName =
  | "linear"
  | "easeIn"
  | "easeOut"
  | "easeInOut"
  | "circIn"
  | "circOut"
  | "circInOut"
  | "backIn"
  | "backOut"
  | "backInOut"
  | "anticipate";
type MotionEasing = MotionEasingName | readonly [number, number, number, number];

const CSS_EASING_TO_MOTION: Readonly<Record<string, MotionEasingName>> = {
  linear: "linear",
  ease: "easeInOut",
  "ease-in": "easeIn",
  "ease-out": "easeOut",
  "ease-in-out": "easeInOut",
};

const CUBIC_BEZIER_PATTERN =
  /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/;

/**
 * `profileData.designTokens.motion` records easing in CSS syntax
 * (`"ease-out"`, `"cubic-bezier(...)"`) so the token list reads the same
 * as a stylesheet. Framer Motion's JS-driven animations don't accept that
 * syntax though — only its own camelCase names or a raw `[x1,y1,x2,y2]`
 * bezier array — so a design-token string has to be converted here rather
 * than cast straight through, which throws "Invalid easing type" at
 * runtime (motion.dev/troubleshooting/invalid-easing-type) for every
 * token that isn't already a literal Framer Motion name.
 */
function toMotionEasing(cssEasing: string): MotionEasing {
  const bezierMatch = CUBIC_BEZIER_PATTERN.exec(cssEasing);
  if (bezierMatch) {
    const [, x1, y1, x2, y2] = bezierMatch;
    return [Number(x1), Number(y1), Number(x2), Number(y2)];
  }
  return CSS_EASING_TO_MOTION[cssEasing] ?? "easeOut";
}

function getMotionToken(name: string, fallbackDurationMs: number): Transition {
  const token = profileData.designTokens.motion.find((entry) => entry.name === name);
  return {
    duration: (token?.durationMs ?? fallbackDurationMs) / 1000,
    ease: toMotionEasing(token?.easing ?? "ease-out"),
  };
}

export const trackTransition = getMotionToken("track-transition", 220);
export const modalTransition = getMotionToken("modal", 180);
export const hoverLiftTransition = getMotionToken("hover-lift", 150);

/** Fade + small upward shift. No scale, no spring bounce. */
export const fadeUpVariants: Variants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: trackTransition },
  exit: { opacity: 0, y: -6, transition: trackTransition },
};

export const fadeVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: modalTransition },
  exit: { opacity: 0, transition: modalTransition },
};

/** Modal content: fade + very slight scale, never a bounce/spring. */
export const modalContentVariants: Variants = {
  initial: { opacity: 0, scale: 0.98, y: 4 },
  animate: { opacity: 1, scale: 1, y: 0, transition: modalTransition },
  exit: { opacity: 0, scale: 0.98, y: 4, transition: modalTransition },
};
