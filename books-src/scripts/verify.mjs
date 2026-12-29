import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { catalog } from "../src/catalog.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "../../books-app");

const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

const server = http.createServer(async (req, res) => {
  let pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (pathname.startsWith("/books-app/")) {
    pathname = pathname.slice("/books-app".length);
  }
  if (pathname === "/" || pathname === "") pathname = "/index.html";
  const file = path.join(appRoot, pathname);
  if (!file.startsWith(appRoot + path.sep) && file !== appRoot) {
    res.writeHead(403);
    res.end();
    return;
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, {
      "content-type": TYPES[path.extname(file)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/books-app/index.html`;

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL || undefined,
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function openPage(viewport) {
  const page = await browser.newPage({ viewport });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(String(error)));
  await page.goto(base);
  await page.waitForFunction(() => window.__PRESS_LIBRARY__ !== undefined, null, { timeout: 20000 });
  await page.waitForFunction(() => document.getElementById("press-experience")?.dataset.shelfState === "ready");
  await page.waitForFunction(() => {
    const loading = document.getElementById("loading-screen");
    return loading && getComputedStyle(loading).visibility === "hidden";
  });
  return { page, consoleErrors };
}

const diag = (page) => page.evaluate(() => window.__PRESS_LIBRARY__.diagnostics());

{
  const { page, consoleErrors } = await openPage({ width: 1440, height: 900 });
  let d = await diag(page);
  check("desktop: all books loaded", d.books === catalog.length, `books=${d.books}, expected=${catalog.length}`);
  check("desktop: starts in browse mode", d.mode === "browse", d.mode);
  check("desktop: no shelf collision at load", d.currentCollision === null && d.collisionRejects === 0, JSON.stringify(d.currentCollision));
  check("desktop: overview framing at load (vPan≈0.5)", Math.abs(d.vPan - 0.5) < 0.05, `vPan=${d.vPan.toFixed(2)}`);

  const readyState = await page.evaluate(() => {
    const status = document.getElementById("experience-status-text");
    const loading = document.getElementById("loading-screen");
    return {
      status: status ? status.textContent : null,
      loadingHidden: loading ? getComputedStyle(loading).visibility === "hidden" : null,
    };
  });
  check("desktop: status pill reports the loaded shelf", readyState.status?.includes(`${catalog.length} volumes ready`), String(readyState.status));
  check("desktop: loading screen clears once ready", readyState.loadingHidden === true);

  await page.mouse.move(720, 450);
  await page.mouse.wheel(0, 1400);
  await page.waitForFunction(() => window.__PRESS_LIBRARY__.diagnostics().vPan > 0.9);
  d = await diag(page);
  check("desktop: wheel down pans to general shelf", d.vPan > 0.9, `vPan=${d.vPan.toFixed(2)}`);

  await page.mouse.wheel(0, -2800);
  await page.waitForFunction(() => window.__PRESS_LIBRARY__.diagnostics().vPan < 0.1);
  d = await diag(page);
  check("desktop: wheel up pans to tech shelf", d.vPan < 0.1, `vPan=${d.vPan.toFixed(2)}`);

  await page.mouse.wheel(1200, 0);
  await page.waitForFunction(() => window.__PRESS_LIBRARY__.diagnostics().activeIndex > 0);
  d = await diag(page);
  check("desktop: horizontal wheel browses shelf", d.activeIndex > 0, `activeIndex=${d.activeIndex}`);

  await page.evaluate(() => window.__PRESS_LIBRARY__.focus(1));
  await page.waitForFunction(() => window.__PRESS_LIBRARY__.diagnostics().mode === "inspect");
  d = await diag(page);
  check("desktop: focus enters inspect mode", d.mode === "inspect", d.mode);

  await page.evaluate(() => window.__PRESS_LIBRARY__.returnToShelf());
  await page.waitForFunction(() => window.__PRESS_LIBRARY__.diagnostics().mode === "browse");
  d = await diag(page);
  check(
    "desktop: return to browse without collisions",
    d.mode === "browse" && d.collisionRejects === 0,
    `mode=${d.mode} rejects=${d.collisionRejects}`
  );

  check("desktop: zero console errors", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
  await page.close();
}

{
  const { page, consoleErrors } = await openPage({ width: 390, height: 844 });
  const d = await diag(page);
  check("mobile: canvas at phone width", d.canvas.clientWidth <= 400, `w=${d.canvas.clientWidth}`);
  check("mobile: portrait starts on tech shelf (vPan≈0)", d.vPan < 0.05, `vPan=${d.vPan.toFixed(2)}`);
  check("mobile: zero console errors", consoleErrors.length === 0, consoleErrors.slice(0, 3).join(" | "));
  await page.close();
}

{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (String(type).includes("webgl")) return null;
      return original.call(this, type, ...rest);
    };
  });
  await page.goto(base);
  await page.waitForFunction(() => document.getElementById("press-experience")?.dataset.shelfState === "failed");

  const fallback = await page.evaluate(() => {
    const root = document.getElementById("press-experience");
    const list = document.getElementById("shelf-fallback-list");
    const panel = document.getElementById("shelf-fallback");
    const loading = document.getElementById("loading-screen");
    return {
      state: root ? root.dataset.shelfState : null,
      panelVisible: panel ? getComputedStyle(panel).display !== "none" : false,
      items: list ? list.childElementCount : 0,
      firstHref: list ? (list.querySelector("a")?.getAttribute("href") ?? null) : null,
      firstRel: list ? (list.querySelector("a")?.getAttribute("rel") ?? null) : null,
      canvasHidden: (() => {
        const canvas = document.getElementById("shelf-canvas");
        return canvas ? getComputedStyle(canvas).display === "none" : false;
      })(),
      loadingHidden: loading ? getComputedStyle(loading).display === "none" : false,
    };
  });

  check("webgl-off: shelf reports the failed state", fallback.state === "failed", String(fallback.state));
  check("webgl-off: catalogue fallback is shown", fallback.panelVisible && fallback.canvasHidden && fallback.loadingHidden);
  check("webgl-off: every volume is listed", fallback.items === catalog.length, `items=${fallback.items}, expected=${catalog.length}`);
  check(
    "webgl-off: links are external and safe",
    Boolean(fallback.firstHref?.startsWith("http")) && fallback.firstRel === "noopener noreferrer",
    `${fallback.firstHref} rel=${fallback.firstRel}`
  );

  await page.close();
}

await browser.close();
server.close();

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
