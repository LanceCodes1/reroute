import { BackToWhatsNext, PREVIEW_H1, PreviewBanner } from "@/components/PreviewParts";
import { COMING_SOON_BANNER } from "@/lib/previews";

// a-coming-soon (Lance, Dec 14): the My Route preview's header (banner, way back, title, line) with nothing else: no
// examples are made up and nothing pretends to work.
export function ComingSoonPreview({ title, line }: { title: string; line: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PreviewBanner text={COMING_SOON_BANNER} />
      <BackToWhatsNext />
      <header className="flex flex-col gap-2">
        <h1 className={PREVIEW_H1}>{title}</h1>
        <p className="text-lg">{line}</p>
      </header>
    </div>
  );
}
