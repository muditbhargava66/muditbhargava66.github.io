import { preview } from "vite";
import { chromium } from "playwright";

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const address = server.httpServer.address();
let browser;
try {
  browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHROMIUM_CHANNEL || undefined,
    headless: true,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion });
    await page.addInitScript(() => {
      window.__profileDrawCalls = 0;
      for (const prototype of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
        for (const method of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
          if (!Object.hasOwn(prototype, method)) continue;
          const original = prototype[method];
          prototype[method] = function (...args) {
            window.__profileDrawCalls += 1;
            return original.apply(this, args);
          };
        }
      }
    });
    await page.goto(`http://127.0.0.1:${address.port}/books-app/`);
    await page.waitForFunction(() => document.getElementById("press-experience")?.dataset.shelfState === "ready");
    // Wait for reduced motion to stop drawing, including on slower graphics hardware.
    if (reducedMotion === "reduce") {
      await page.waitForFunction(
        () => {
          const now = performance.now();
          if (window.__profileLastCount !== window.__profileDrawCalls) {
            window.__profileLastCount = window.__profileDrawCalls;
            window.__profileLastChange = now;
          }
          return window.__profileDrawCalls > 0 && now - window.__profileLastChange > 1000;
        },
        null,
        { polling: 200, timeout: 30000 }
      );
    } else {
      await page.waitForTimeout(5000);
    }
    const sample = await page.evaluate(async () => {
      window.__profileDrawCalls = 0;
      const start = performance.now();
      await new Promise((resolve) => setTimeout(resolve, 3000));
      return { drawCalls: window.__profileDrawCalls, seconds: (performance.now() - start) / 1000 };
    });
    console.log(
      `${reducedMotion}: ${sample.drawCalls} draw calls in ${sample.seconds.toFixed(2)}s (${(sample.drawCalls / sample.seconds).toFixed(1)}/s)`
    );
    await page.close();
  }
} finally {
  await browser?.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
