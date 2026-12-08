// The hero's background slot (U37). Today: the static night-road art. Later, pass `media` to swap it, for example
//   <HeroBackdrop media={<Image src="/hero.jpg" alt="" fill priority className="object-cover" />} />
//   <HeroBackdrop media={<video src="/hero.mp4" poster="/hero.jpg" autoPlay muted loop playsInline className="size-full object-cover" />} />
// (a looping video should pause under Reduce Motion). The scrim on top always stays, so the words keep AA contrast.
export function HeroBackdrop({ media }: { media?: React.ReactNode }) {
  return (
    <div data-hero-media aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 overflow-clip">
      {/* .night-road sets its own position, so it gets a positioned wrapper; the mask fades its top edge into the night. */}
      {media ?? (
        <div className="absolute inset-x-0 bottom-0 h-[46%] [mask-image:linear-gradient(to_bottom,transparent,black_45%)]">
          <div className="night-road size-full opacity-60" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-background/40 via-background/40 to-background/90" />
    </div>
  );
}
