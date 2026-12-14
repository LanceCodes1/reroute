import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { SHARE, SHARE_COLORS as C } from "@/lib/shareMeta";

// The 1200×630 share picture (Lance, Dec 13): the logo, the line, the site address and a small "Sample data" tag on a
// light background. Drawn at build time (static); Manrope Bold is the site's heading font, as a TTF for the renderer.
export async function shareImage() {
  const [font, logo] = await Promise.all([
    readFile(join(process.cwd(), "src/assets/og/Manrope-Bold.ttf")),
    readFile(join(process.cwd(), "public/brand/reroute-lockup-on-light.png")),
  ]);
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: C.background,
          padding: "64px 80px",
          fontFamily: "Manrope",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the renderer needs a plain img */}
          <img src={logoSrc} width={436} height={80} alt="" />
          <div
            style={{
              display: "flex",
              background: C.tagFill,
              color: C.tagText,
              fontSize: 28,
              padding: "10px 24px",
              borderRadius: 999,
            }}
          >
            {SHARE.tag}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div style={{ display: "flex", color: C.text, fontSize: 84, lineHeight: 1.08, letterSpacing: -1.5, maxWidth: 980 }}>
            {SHARE.line}
          </div>
          {/* A short route line: amber start, teal road (decoration only). */}
          <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
            <div style={{ display: "flex", width: 22, height: 22, borderRadius: 999, background: C.tagFill, border: `4px solid ${C.text}` }} />
            <div style={{ display: "flex", width: 220, height: 8, background: C.route, borderRadius: 4 }} />
          </div>
        </div>
        <div style={{ display: "flex", color: C.site, fontSize: 36 }}>{SHARE.site}</div>
      </div>
    ),
    { ...SHARE.size, fonts: [{ name: "Manrope", data: font, weight: 700, style: "normal" }] },
  );
}
