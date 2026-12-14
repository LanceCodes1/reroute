import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Manrope, Poppins } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { MotionProvider } from "@/components/motion-provider";
import { SiteHeader } from "@/components/SiteHeader";
import { Suspense } from "react";
import { AppShell, ShellFrame } from "@/components/AppShell";
import { flyerParticipantsEnabled } from "@/lib/flyer/flyerCap";
import { THEME_SCRIPT } from "@/lib/theme";
import { AriCopilotMount } from "@/components/AriCopilotMount";
import { currentStoryVideo } from "@/lib/storyVideo";
import { shareMetadata } from "@/lib/shareMeta";

// Two fonts (Lance, Dec 6): Manrope for headings, Atkinson Hyperlegible Next for body and numbers.
// Each exposes a CSS variable that globals.css maps to --font-heading and --font-sans.
const atkinsonSans = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson-sans",
  subsets: ["latin"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

// Brand kit (Lance approved this one exception, Dec 9): Poppins Bold for the logo wordmark only, never for page text.
const poppinsWordmark = Poppins({
  variable: "--font-poppins-wordmark",
  subsets: ["latin"],
  weight: "700",
});

// a-og-image: Open Graph and Twitter tags (and reroutenav.com as the base for the share image) for every page.
export const metadata: Metadata = {
  ...shareMetadata,
  title: "Reroute | See where paid programs lead",
  description: "Paid programs for people coming home. See what each one pays and where people who went before you ended up.",
};

// viewport-fit=cover lets env(safe-area-inset-bottom) work, so the phone bottom nav clears the iPhone home indicator.
export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  const storyHref = currentStoryVideo()?.href ?? null;
  // Flyer Drop v2: "Send a flyer" in the nav only while the participant feature is on (read on the server).
  const flyerNav = flyerParticipantsEnabled({
    FLYER_DROP_DISABLED: process.env.FLYER_DROP_DISABLED,
    FLYER_DROP_PARTICIPANTS_DISABLED: process.env.FLYER_DROP_PARTICIPANTS_DISABLED,
  });
  return (
    // U50: THEME_SCRIPT adds the "dark" class before the first paint when dark mode was chosen (no flash, no cookie, so
    // static pages stay static); suppressHydrationWarning allows that class on <html>.
    <html
      lang="en"
      className={`${atkinsonSans.variable} ${manrope.variable} ${poppinsWordmark.variable} h-full`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col antialiased font-sans">
        {/* Not `dynamic`: the provider reads no request data, so static pages stay static. */}
        <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/">
          <MotionProvider>
            {/* usePathname needs Suspense on dynamic routes; the fallback is the same frame, so nothing jumps. */}
            <Suspense fallback={<ShellFrame pathname={null} storyHref={storyHref} flyerNav={flyerNav}>{children}</ShellFrame>}>
              <AppShell header={<SiteHeader />} storyHref={storyHref} flyerNav={flyerNav}>{children}</AppShell>
            </Suspense>
            <AriCopilotMount />
          </MotionProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
