"use client";

import { SignIn } from "@clerk/nextjs";
import { useTheme } from "@/components/ThemeToggle";
import { SIGN_IN_APPEARANCE, SIGN_IN_APPEARANCE_DARK } from "@/lib/signInAppearance";

// U50: Clerk's sign-in box in the current mode's colors (Clerk's own footer stays).
export function ThemedSignIn({ fallbackRedirectUrl, signUpFallbackRedirectUrl }: { fallbackRedirectUrl: string; signUpFallbackRedirectUrl: string }) {
  const theme = useTheme();
  return (
    <SignIn
      fallbackRedirectUrl={fallbackRedirectUrl}
      signUpFallbackRedirectUrl={signUpFallbackRedirectUrl}
      appearance={theme === "dark" ? SIGN_IN_APPEARANCE_DARK : SIGN_IN_APPEARANCE}
    />
  );
}
