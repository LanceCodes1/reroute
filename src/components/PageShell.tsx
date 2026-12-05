// One page wrapper so Browse, program detail and Admin share padding, spacing and widths.
// Page-enter is the CSS .page-enter class (globals.css): fade and slide, fade only under Reduce Motion.
const WIDTH = { reading: "max-w-3xl", wide: "max-w-5xl" } as const;

export function PageShell({ width, children }: { width: keyof typeof WIDTH; children: React.ReactNode }) {
  return (
    <main className={`page-enter mx-auto flex w-full ${WIDTH[width]} flex-1 flex-col gap-6 bg-background px-4 py-8 sm:px-6`}>
      {children}
    </main>
  );
}
