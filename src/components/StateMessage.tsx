import type { ReactNode } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

// One look for every "something isn't here or didn't load" state: a plain-words heading, one sentence, then the next step.
// Actions go first as the primary (amber) button, then a quieter link. Errors are announced (role="alert").
export function StateMessage({
  title,
  headingLevel = 1,
  alert = false,
  actions,
  children,
}: {
  title: string;
  headingLevel?: 1 | 2;
  alert?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const Heading = headingLevel === 1 ? "h1" : "h2";
  return (
    <Card as="section" role={alert ? "alert" : undefined} className="flex flex-col items-start gap-4">
      <Heading className="font-heading text-[22px] leading-7 font-bold text-foreground md:text-[26px] md:leading-8">{title}</Heading>
      {children && <div className="flex flex-col gap-2 text-foreground/85">{children}</div>}
      {actions && <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">{actions}</div>}
    </Card>
  );
}

// The primary next step: a link that looks like the amber button.
export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`${buttonVariants({ size: "action-lg" })} w-full sm:w-auto`}>
      {children}
    </Link>
  );
}

// A quieter way out: the outline button.
// A long label wraps instead of widening the page.
export function SecondaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={`${buttonVariants({ variant: "outline", size: "action" })} h-auto! min-h-[52px] w-full py-2 text-center whitespace-normal! sm:w-auto`}
    >
      {children}
    </Link>
  );
}
