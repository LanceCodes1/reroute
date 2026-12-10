"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Round 3: poster first (a local picture, no YouTube request). The iframe is added only after the visitor clicks Play.
export function StoryPlayer({ embedUrl, title }: { embedUrl: string; title: string }) {
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  // The Play button leaves the page when the video loads, so keyboard focus moves to the video instead of falling to the top.
  useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[20px] border bg-black">
      {playing ? (
        <iframe
          ref={frame}
          tabIndex={-1}
          src={embedUrl}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <>
          <Image
            src="/hero/reroute-hero-desktop.png"
            alt=""
            fill
            sizes="(min-width: 768px) 768px, 100vw"
            quality={60}
            className="object-cover object-[72%_62%]"
          />
          <div className="absolute inset-0 flex items-center justify-center bg-black/35">
            <button
              type="button"
              onClick={() => setPlaying(true)}
              className={cn(buttonVariants({ size: "action-lg" }), "glow cursor-pointer")}
            >
              <span aria-hidden="true">▶</span> Play
              <span className="sr-only"> {title}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
