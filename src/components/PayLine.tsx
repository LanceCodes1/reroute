import { payDisplay, type PaySize } from "@/lib/payDisplay";

// The pay is the biggest figure on a program card and page (28/32, tabular). The conditions note sits under it, quieter.
// formatPay owns the words; this only chooses the size. One element, so the line still reads as one.
const FIGURE: Record<PaySize, string> = {
  large: "text-[28px] leading-8 font-bold md:text-[32px] md:leading-9",
  medium: "text-2xl leading-8 font-bold",
  small: "text-xl leading-7 font-semibold",
};

export function PayLine({ text, className = "" }: { text: string; className?: string }) {
  const { figure, note, size } = payDisplay(text);
  return (
    <p className={`num text-foreground ${className}`}>
      <span className={FIGURE[size]}>{figure}</span>
      {note && (
        <>
          {" "}
          <span className="block text-sm font-normal text-muted-foreground">{note}</span>
        </>
      )}
    </p>
  );
}
