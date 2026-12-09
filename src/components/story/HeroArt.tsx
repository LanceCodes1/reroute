import { getImageProps } from "next/image";

// Lance's approved "Four Roads" art (public/hero/, used as it is: no redrawing, recoloring or filters). Next's image tools
// make the web-sized copies. Art direction with <picture>: from 768 px the desktop picture, below it the mobile one, so a
// phone never downloads the desktop picture. Decoration only (empty alt). Loaded early (eager, high priority); it fills
// the hero's fixed box, so nothing jumps.
const DESKTOP = { src: "/hero/reroute-hero-desktop.png", width: 1672, height: 941 };
const MOBILE = { src: "/hero/reroute-hero-mobile.png", width: 941, height: 1672 };

export function HeroArt() {
  const common = { alt: "", sizes: "100vw", quality: 75 };
  const {
    props: { srcSet: desktop },
  } = getImageProps({ ...common, ...DESKTOP });
  const {
    props: { srcSet: mobile, ...rest },
  } = getImageProps({ ...common, ...MOBILE });
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={desktop} />
      <img
        {...rest}
        srcSet={mobile}
        alt=""
        loading="eager"
        fetchPriority="high"
        decoding="async"
        // Phones: the calm sky at the top, the roads below. 768–1023 px (a tall crop of the wide picture): its calm left side
        // behind the words, the roads to the right. 1024 px and up: the whole width, a little low.
        className="absolute inset-0 size-full object-cover object-[50%_0%] md:object-[22%_60%] lg:object-[72%_62%]"
      />
    </picture>
  );
}
