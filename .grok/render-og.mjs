import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 2,
});
page.on("pageerror", (err) => console.error("PAGE", err.message));
page.on("console", (msg) => {
  if (msg.type() === "error") console.error("CONSOLE", msg.text());
});
await page.goto("http://127.0.0.1:8791/.grok/og-render.html", {
  waitUntil: "networkidle",
  timeout: 30000,
});
await page.waitForSelector("body[data-ready='1']", { timeout: 20000 });
const box = await page.locator(".name").boundingBox();
console.log("title-box", JSON.stringify(box));
const gl = await page.getAttribute("body", "data-gl");
console.log("gl", gl);
await page.screenshot({
  path: "/workspace/.grok/og-raw.png",
  type: "png",
});
await browser.close();
console.log("wrote /workspace/.grok/og-raw.png");
