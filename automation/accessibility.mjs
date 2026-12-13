import { once } from "node:events";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { server } from "../src/server.ts";

const app = server().listen(0, "127.0.0.1");
await once(app, "listening");
const root = `http://127.0.0.1:${app.address().port}`;
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const resp = await fetch(`${root}/api/meetings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Знакомство", description: "Проверка", duration: 30 }),
  });
  if (!resp.ok) throw Error("No test data");
  const type = await resp.json();
  const issues = [];
  const pages = [];
  for (const [path, ready] of [
    ["/", ".hero"],
    ["/#booking", ".meeting"],
    ["/#owner", "form"],
    [`/#booking/${type.id}`, "button[data-date]"],
  ]) {
    await page.goto(root + path);
    await page.waitForSelector(ready, { timeout: 5000 });
    if (!(await page.evaluate(() => Boolean(window.axe))))
      await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
    const results = await page.evaluate(async () => {
      const { violations } = await window.axe.run();
      return violations.map((v) => ({
        rule: v.id,
        impact: v.impact,
        help: v.help,
        selector: v.nodes[0].target[0],
      }));
    });
    const route = path.replace(type.id, ":id");
    pages.push(route);
    for (const result of results)
      issues.push({
        page: route,
        key: ["axe", result.rule, route, result.selector].join("|"),
        ...result,
      });
  }
  console.log(JSON.stringify(issues).slice(0, 1000));
  writeFileSync(
    "accessibility-report.json",
    JSON.stringify({ commit: process.env.GITHUB_SHA, pages, issues }, null, 2),
  );
} finally {
  await browser.close();
  app.close();
}
