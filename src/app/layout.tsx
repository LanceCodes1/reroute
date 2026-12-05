import type { Metadata } from "next";
import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
  Space_Grotesk,
} from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { MotionProvider } from "@/components/motion-provider";
import { SiteHeader } from "@/components/SiteHeader";
import { Suspense } from "react";
import { AppShell, ShellFrame } from "@/components/AppShell";

// Each font exposes a CSS variable that globals.css maps to --font-sans, --font-mono, and --font-heading.
const atkinsonSans = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson-sans",
  subsets: ["latin"],
});

const atkinsonMono = Atkinson_Hyperlegible_Mono({
  variable: "--font-atkinson-mono",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Reroute | See where paid programs lead",
  description: "Compare paid learn-and-earn programs by where people who went before actually landed.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${atkinsonSans.variable} ${atkinsonMono.variable} ${spaceGrotesk.variable} h-full`}
    >
      <body className="min-h-full flex flex-col antialiased font-sans">
        {/* Not `dynamic`: the provider reads no request data, so static pages stay static. */}
        <ClerkProvider signInUrl="/sign-in" afterSignOutUrl="/">
          <MotionProvider>
            {/* usePathname needs Suspense on dynamic routes; the fallback is the same frame, so nothing jumps. */}
            <Suspense fallback={<ShellFrame pathname={null}>{children}</ShellFrame>}>
              <AppShell header={<SiteHeader />}>{children}</AppShell>
            </Suspense>
          </MotionProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
