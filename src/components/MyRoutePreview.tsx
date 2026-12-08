import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BackToWhatsNext, OffButton, PREVIEW_H1, PreviewBanner } from "@/components/PreviewParts";
import { MY_ROUTE_LINE, type SavedRouteView } from "@/lib/previews";
import { cn } from "@/lib/utils";

const KIND = { comparison: "Saved comparison", stack: "Saved stack" } as const;

// U45 My Route preview: saved routes with View and Delete. Takes the routes as props so saved data can come in later.
export function MyRoutePreview({ routes }: { routes: SavedRouteView[] }) {
  return (
    <div className="flex flex-col gap-6">
      <PreviewBanner />
      <BackToWhatsNext />
      <header className="flex flex-col gap-2">
        <h1 className={PREVIEW_H1}>My Route</h1>
        <p className="text-lg">{MY_ROUTE_LINE}</p>
        <p className="text-sm text-muted-foreground">Two example routes, built from today&apos;s sample programs. Nothing here was saved by you.</p>
      </header>

      <ul className="flex flex-col gap-4">
        {routes.map((r) => (
          <Card as="li" key={r.title} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="w-fit rounded-full border bg-muted px-3 py-0.5 text-sm font-semibold text-foreground">{KIND[r.kind]}</span>
              <h2 className="font-heading text-lg leading-6 font-bold md:text-xl md:leading-7">{r.title}</h2>
            </div>
            <ul className="flex flex-col gap-2">
              {r.programs.map((p) => (
                <li key={p.id} className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <span>{p.name}</span>
                  <span className="num font-semibold">{p.payText}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              {r.viewHref ? (
                <Link href={r.viewHref} className={cn(buttonVariants({ variant: "outline", size: "action" }))}>
                  View
                </Link>
              ) : (
                <OffButton>View</OffButton>
              )}
              <OffButton>Delete</OffButton>
            </div>
          </Card>
        ))}
      </ul>
    </div>
  );
}
