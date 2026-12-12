import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const server = createServer(async (req, res) => {
  const name = req.url === "/" ? "index.html" : req.url.slice(1);
  if (!/^[\w-]+\.(js|html|css|json|svg)$/.test(name))
    return res.writeHead(404).end();
  try {
    const body = await readFile("dist/" + name);
    res.setHeader(
      "Content-Type",
      {
        js: "text/javascript",
        css: "text/css",
        json: "application/json",
        html: "text/html",
        svg: "image/svg+xml",
      }[name.split(".")[1]],
    );
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
if (!process.env.APP_URL)
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url =
  process.env.APP_URL || "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch(
  process.platform === "win32"
    ? { channel: "msedge", chromiumSandbox: true }
    : {},
);
try {
  for (const width of [360, 390, 768, 1024, 1440]) {
    const p = await browser.newPage({
      viewport: { width, height: width < 600 ? 850 : 1000 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await p.goto(url);
    await p.waitForSelector("#one");
    await p.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    async function audit(page) {
      if (process.env.CAPTURE)
        await p.screenshot({
          path: process.env.CAPTURE + "/" + page + "-" + width + ".png",
          fullPage: page === "match",
        });
      const size = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(size <= width, page + " " + size + " > " + width);
      const issues = await p.evaluate(async () =>
        (
          await axe.run({
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
            },
          })
        ).violations.map((i) => [i.id, i.nodes[0].target]),
      );
      assert.deepEqual(issues, []);
    }
    await audit("match");
    const before = await p.innerText(".labels");
    await p.focus("#swap");
    await p.keyboard.press("Enter");
    assert.equal(await p.inputValue("#two"), "Spain");
    await p.selectOption("#one", "Bosnia and Herzegovina");
    await p.selectOption("#venue", "1");
    assert.notEqual(await p.innerText(".labels"), before);
    await audit("long");
    await p.click('[href="#cup"]');
    await p.click("#run");
    await p.waitForSelector("#measure");
    assert.match(await p.innerText("#report"), /Spain won 1036 titles/);
    await p.click("summary");
    assert.equal(await p.locator(".result").count(), 31);
    await audit("cup");
    await p.selectOption("#measure", "Last 32");
    await p.selectOption("#bonus", "+100");
    await p.fill("#seed", "55");
    await p.click("#run");
    await p.getByText(/Seed 55/).waitFor();
    await p.click('[href="#scores"]');
    await p
      .getByText(/After extra time/)
      .first()
      .waitFor();
    await p.selectOption("#stage", "All 104 matches");
    assert.equal(await p.locator(".result").count(), 104);
    await audit("scores");
    await p.click('[href="#study"]');
    await p.waitForSelector(".metric");
    await audit("study");
    assert.deepEqual(errors, []);
    await p.close();
    console.log(width, "passed");
  }
  const p = await browser.newPage();
  await p.route("**/study.json", (r) => r.abort());
  await p.goto(url);
  await p.waitForSelector("#retry");
  await p.unroute("**/study.json");
  await p.click("#retry");
  await p.waitForSelector("#one");
} finally {
  await browser.close();
  server.close();
}
