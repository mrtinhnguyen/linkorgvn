/**
 * Render the Link.org.vn raster brand assets from their SVG/HTML sources.
 *
 *   node scripts/brand/render-brand-assets.mjs
 *
 * Writes server/public/default-favicon.png (512), default-app-icon.png (1024)
 * and default-og-image.png (1200x630). Uses the installed Microsoft Edge or
 * Google Chrome when Playwright's own browser is not downloaded.
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "../..");
const markSvg = fs.readFileSync(
	path.join(root, "client/assets/brand/linkorgvn-mark.svg"),
	"utf8"
);
const out = (name) => path.join(root, "server/public", name);

async function launch() {
	for (const channel of [undefined, "msedge", "chrome"]) {
		try {
			return await chromium.launch(channel ? { channel } : {});
		} catch {
			/* try the next browser */
		}
	}
	throw new Error("No Chromium-based browser found for rendering.");
}

const browser = await launch();

async function renderSvg(svg, size, file) {
	const page = await browser.newPage({
		viewport: { width: size, height: size },
	});
	const sized = svg.replace(
		/width="64" height="64"/,
		`width="${size}" height="${size}"`
	);
	await page.setContent(
		`<body style="margin:0;background:transparent">${sized}</body>`
	);
	await page.screenshot({ path: file, omitBackground: true });
	await page.close();
}

await renderSvg(markSvg, 512, out("default-favicon.png"));
// Home-screen icons are masked by the OS: fill the whole square, no rounded corners.
await renderSvg(
	markSvg.replace(/rx="15"/, 'rx="0"'),
	1024,
	out("default-app-icon.png")
);

const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await og.goto(
	pathToFileURL(path.join(root, "scripts/brand/og-image.html")).href
);
await og.screenshot({ path: out("default-og-image.png") });
await browser.close();

console.log("Rendered favicon, app icon and og:image into server/public/.");
