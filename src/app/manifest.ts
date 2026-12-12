import type { MetadataRoute } from "next";

// U37 first stop: an installed (home screen) Reroute opens on the landing page. display "browser" keeps it opening
// like the website, so nothing else about the app changes. Icons are the brand kit's (Dec 9): icon.png 512 and apple-icon.png 180.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Reroute",
    short_name: "Reroute",
    description: "Paid programs for people coming home. See what each one pays and where people who went before you ended up.",
    start_url: "/",
    scope: "/",
    display: "browser",
    background_color: "#101820",
    theme_color: "#101820",
    icons: [
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
    ],
  };
}
