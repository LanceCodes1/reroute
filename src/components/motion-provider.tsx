"use client";

import { MotionConfig } from "motion/react";

// Motion's default is "never", so this turns on respect for the device's Reduce Motion setting.
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
