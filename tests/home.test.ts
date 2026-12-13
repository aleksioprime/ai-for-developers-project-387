import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Главная страница объясняет сервис и ведёт к выбору времени", async () => {
  const page = await readFile("web/index.html", "utf8");
  assert.match(page, /<h1[^>]*>[^<]*звонок/i);
  assert.match(page, /href="#booking"[^>]*>Выбрать время/);
  assert.match(page, /href="#owner"/);
});
