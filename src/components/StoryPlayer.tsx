"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type Ref } from "react";
import { buttonVariants } from "@/components/ui/button";
import { STORY_NOTE, STORY_POSTER, type StoryVideo } from "@/lib/storyVideo";
import { cn } from "@/lib/utils";

type FrameProps = { video: StoryVideo; playing: boolean; onPlay: () => void; frameRef?: Ref<HTMLIFrameElement> };

// Click-to-play: a local poster and a Play button first (no YouTube request, nothing autoplays on load). The nocookie
// iframe, captions on, is added only after the click. Pure so the before/after can be tested without a browser.
export function StoryFrame({ video, playing, onPlay, frameRef }: FrameProps) {
  return (
    <figure className="flex flex-col gap-3">
      <div className="relative aspect-video w-full overflow-hidden rounded-[20px] border bg-black">
        {playing ? (
          <iframe
            ref={frameRef}
            tabIndex={-1}
            src={video.embedUrl}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full border-0"
          />
        ) : (
          <>
            <Image
              src={STORY_POSTER.src}
              alt={STORY_POSTER.alt}
              fill
              unoptimized
              sizes="(min-width: 768px) 896px, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-black/35">
              <button
                type="button"
                onClick={onPlay}
                className={cn(buttonVariants({ size: "action-lg" }), "glow cursor-pointer")}
              >
                <span aria-hidden="true">▶</span> Play
                <span className="sr-only"> {video.title}</span>
              </button>
            </div>
          </>
        )}
      </div>
      <figcaption className="w-fit rounded-full border bg-background px-3 py-1 text-sm text-muted-foreground">{STORY_NOTE}</figcaption>
    </figure>
  );
}

export function StoryPlayer({ video }: { video: StoryVideo }) {
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  // The Play button leaves the page when the video loads, so keyboard focus moves to the video instead of falling to the top.
  useEffect(() => {
    if (playing) frame.current?.focus();
  }, [playing]);
  return <StoryFrame video={video} playing={playing} onPlay={() => setPlaying(true)} frameRef={frame} />;
}
