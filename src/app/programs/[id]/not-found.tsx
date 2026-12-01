import Link from "next/link";

// Shown for an unknown or retired program id.
export default function ProgramNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-start gap-4 bg-background px-4 py-8">
      <h1 className="font-heading text-2xl font-semibold text-primary">Program not found</h1>
      <Link
        href="/programs"
        className="text-primary underline-offset-4 hover:underline focus-visible:underline"
      >
        ← All programs
      </Link>
    </main>
  );
}
