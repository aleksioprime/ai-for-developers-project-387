import assert from "node:assert/strict";
import { once } from "node:events";
import test, { type TestContext } from "node:test";
import { server } from "../src/server.ts";

const intro = { title: "Знакомство", description: "Обсудим задачу", duration: 30 };
async function setup(t: TestContext) {
  const app = server().listen(0, "127.0.0.1");
  t.after(() => {
    app.close();
  });
  await once(app, "listening");
  const addr = app.address();
  assert(addr && typeof addr !== "string");
  const url = `http://127.0.0.1:${addr.port}/api/meetings`;
  return {
    list: () => fetch(url),
    add: (body: string) =>
      fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body }),
  };
}
test("Владелец создаёт типы, гость видит их в каталоге", async (t) => {
  const api = await setup(t);
  assert.deepEqual(await (await api.list()).json(), []);
  const created = [];
  for (const body of [intro, { ...intro, title: "Разбор", duration: 60 }]) {
    const res = await api.add(JSON.stringify(body));
    assert.equal(res.status, 200);
    const result = await res.json();
    assert.equal(typeof result.id, "string");
    assert(result.id);
    assert.deepEqual(result, { ...body, id: result.id });
    created.push(result);
  }
  assert.notEqual(created[0].id, created[1].id);
  const list = await api.list();
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), created);
});
test("Ошибочные поля и невалидный JSON не попадают в каталог", async (t) => {
  const api = await setup(t);
  const invalid = [
    { title: " " },
    { title: "x".repeat(81) },
    { description: "" },
    { description: "y".repeat(401) },
    { duration: 0 },
    { duration: 541 },
    { duration: 1.5 },
    { duration: "30" },
  ];
  for (const body of [
    "null",
    "{",
    "[]",
    ...invalid.map((b) => JSON.stringify({ ...intro, ...b })),
  ]) {
    const res = await api.add(body);
    assert.equal(res.status, 400, body);
    assert.match((await res.json()).message, /\S/);
  }
  assert.deepEqual(await (await api.list()).json(), []);
});
