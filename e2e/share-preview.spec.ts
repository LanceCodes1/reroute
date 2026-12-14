import { expect, test } from "@playwright/test";

// a-og-image (Lance, Dec 13): a share preview on every page. The image routes return a 1200×630 PNG, and the page head
// has the Open Graph and Twitter tags (large image card). Read only.
const pngSize = (b: Buffer) => ({ width: b.readUInt32BE(16), height: b.readUInt32BE(20) });

for (const path of ["/opengraph-image", "/twitter-image"]) {
  test(`GET ${path}: 200, image/png, 1200×630`, async ({ request }) => {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("image/png");
    const body = await res.body();
    expect(body.subarray(1, 4).toString()).toBe("PNG");
    expect(pngSize(body)).toEqual({ width: 1200, height: 630 });
  });
}

for (const path of ["/", "/programs", "/compare?ids=prog-cashout-crew,prog-night-aide,prog-peer-support"]) {
  test(`${path}: the head has og:image and a large Twitter card`, async ({ page }) => {
    await page.goto(path);
    const head = page.locator("head");
    const content = (sel: string) => head.locator(sel).first().getAttribute("content");
    // Changed Dec 13 (Lance approved; logged in docs/logs/og-image.md): on Vercel, Next points the built-in image files at
    // the deployment's own address (the branch URL on previews), not metadataBase. Either that address or reroutenav.com.
    const own = new URL(page.url()).host;
    const imageAt = (url: string | null, file: string) => {
      const u = new URL(url ?? "");
      expect(u.protocol).toBe("https:");
      expect([own, "reroutenav.com"]).toContain(u.host);
      expect(u.pathname).toBe(file);
    };
    imageAt(await content('meta[property="og:image"]'), "/opengraph-image");
    expect(await content('meta[property="og:image:width"]')).toBe("1200");
    expect(await content('meta[property="og:image:height"]')).toBe("630");
    expect(await content('meta[property="og:image:alt"]')).toContain("See where paid programs actually lead.");
    expect(await content('meta[property="og:title"]')).toBeTruthy();
    expect(await content('meta[property="og:description"]')).toBeTruthy();
    expect(await content('meta[property="og:url"]')).toBe("https://reroutenav.com");
    expect(await content('meta[name="twitter:card"]')).toBe("summary_large_image");
    imageAt(await content('meta[name="twitter:image"]'), "/twitter-image");
  });
}
