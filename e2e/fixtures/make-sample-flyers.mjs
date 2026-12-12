// "Try a sample flyer" tray (Lance, Dec 10): renders the 4 new fictional flyers from HTML, copies the 2 existing ones,
// and writes a small WebP thumbnail for each into public/sample-flyers. Rebuild with:
//   node e2e/fixtures/make-sample-flyers.mjs
// Every name, place and link is fictional (.example.org). Every flyer carries "Sample flyer — fictional program".
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, "../../public/sample-flyers");
mkdirSync(out, { recursive: true });

const LABEL = "Sample flyer — fictional program";

const flyer = ({ bigSize = 112, dark, accent, badge, title, org, payTop, payBig, payBottom, checks, condition, info }) => `<!doctype html>
<html><head><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1275px; min-height: 1650px; font-family: "Avenir Next", "Helvetica Neue", Arial, sans-serif; background: #fffaf2; color: #13242c; display: flex; flex-direction: column; }
  header, .org, .pay, ul, .cond, footer { flex: none; }
  header { background: ${dark}; color: #fff; padding: 80px 80px 100px; text-align: center; border-bottom-left-radius: 50% 60px; border-bottom-right-radius: 50% 60px; position: relative; overflow: hidden; }
  header::after { content: ""; position: absolute; right: -120px; top: -120px; width: 380px; height: 380px; border-radius: 50%; background: rgba(255,255,255,.12); }
  .kicker { color: ${accent}; font-size: 72px; font-weight: 800; letter-spacing: 1px; }
  h1 { font-size: 80px; font-weight: 800; line-height: 1.12; margin-top: 18px; }
  .org { text-align: center; font-size: 44px; font-weight: 600; margin-top: 60px; }
  .pay { margin: 44px auto 0; background: ${badge}; color: #fff; border-radius: 40px; padding: 36px 60px; text-align: center; width: 900px; }
  .pay .top { font-size: 46px; font-weight: 600; }
  .pay .big { font-size: ${bigSize}px; font-weight: 800; line-height: 1.05; }
  .pay .bottom { font-size: 44px; font-weight: 600; }
  ul { list-style: none; padding: 0; margin: 56px auto 0; width: 1000px; display: flex; flex-direction: column; gap: 26px; }
  li { font-size: 46px; font-weight: 500; display: flex; gap: 22px; align-items: center; }
  li::before { content: "✓"; flex: none; width: 52px; height: 52px; border-radius: 50%; background: ${dark}; color: #fff; font-size: 34px; display: grid; place-items: center; }
  .cond { margin: 48px auto 0; width: 1050px; background: #e9f2f2; border-radius: 60px; padding: 28px 40px; text-align: center; font-size: 44px; font-weight: 600; }
  .info { margin-top: auto; padding: 40px 0 48px; text-align: center; font-size: 66px; font-weight: 800; color: ${dark}; }
  footer { background: #0b2730; color: #d9e6ea; text-align: center; padding: 34px; font-size: 38px; }
</style></head><body>
  <header><div class="kicker">PAID TRAINING —</div><h1>${title}</h1></header>
  <div class="org">${org}</div>
  <div class="pay"><div class="top">${payTop}</div><div class="big">${payBig}</div><div class="bottom">${payBottom}</div></div>
  <ul>${checks.map((c) => `<li>${c}</li>`).join("")}</ul>
  ${condition ? `<div class="cond">${condition}</div>` : ""}
  <div class="info">Info: ${info}</div>
  <footer>${LABEL}</footer>
</body></html>`;

const NEW = {
  "northgate-farm.png": flyer({
    dark: "#1f5130", accent: "#f2c14e", badge: "#2f7d46",
    title: "Northgate Urban Farm Crew",
    org: "Northgate Growers Co-op · Compton",
    payTop: "Weekly stipend", payBig: "$400 a week", payBottom: "paid every Friday",
    checks: ["10 weeks · 25 hours a week", "Grow, harvest and sell at the farm stand", "Earn a Food Handler card"],
    condition: "Stipend paid for weeks you attend",
    info: "northgate.example.org",
  }),
  "lakeview-forklift.png": flyer({
    dark: "#243b6b", accent: "#ffb347", badge: "#3557a0",
    title: "Lakeview Forklift &amp; Warehouse Pathway",
    org: "Lakeview Workforce Alliance · Inglewood",
    payTop: "Earn", payBig: "$1,500", payBottom: "paid in 3 milestones",
    checks: ["Finish the safety course", "Pass the forklift driving test", "Complete a 4-week warehouse placement"],
    condition: "Each payment after you reach that step",
    info: "lakeview.example.org",
  }),
  "sunline-solar.png": flyer({
    dark: "#7a3b0c", accent: "#ffd166", badge: "#c25a12",
    title: "Sunline Solar Install Bootcamp",
    org: "Sunline Energy Training Center · Pomona",
    payTop: "Get paid", payBig: "$3,000", payBottom: "total for the 8-week program",
    checks: ["8 weeks · Monday to Thursday", "Free bus pass", "Free work boots and tools"],
    condition: "",
    info: "sunline.example.org",
  }),
  "open-door-service.png": flyer({
    dark: "#4a2a6a", accent: "#f7a8c4", badge: "#6b3f96",
    title: "Open Door Customer Service Academy",
    org: "Open Door Family Works · Pasadena",
    bigSize: 88, payTop: "This is a", payBig: "Paid program", payBottom: "ask about pay at the info session",
    checks: ["6 weeks · mornings", "Practice calls, email and front-desk work", "Help with resumes and interviews"],
    condition: "Info sessions every Tuesday at 10 AM",
    info: "opendoor.example.org",
  }),
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1275, height: 1650 } });
for (const [name, html] of Object.entries(NEW)) {
  await page.setContent(html);
  await page.screenshot({ path: path.join(out, name), fullPage: true });
  console.log("wrote", name);
}
await browser.close();

// The two flyers we already had: Bridgeway (flat) and Harbor Lights (the corkboard photo).
copyFileSync(path.join(here, "flyers/Bridgeway-flyer-flat.png"), path.join(out, "bridgeway.png"));
copyFileSync(path.join(here, "flyers/Harbor-Lights-flyer-photo.jpg"), path.join(out, "harbor-lights-photo.jpg"));

for (const name of ["bridgeway.png", "harbor-lights-photo.jpg", ...Object.keys(NEW)]) {
  const thumb = name.replace(/\.(png|jpg)$/, "-thumb.webp");
  await sharp(path.join(out, name)).resize({ width: 320 }).webp({ quality: 72 }).toFile(path.join(out, thumb));
  console.log("wrote", thumb);
}
