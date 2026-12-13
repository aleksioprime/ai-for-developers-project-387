import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { server } from "../src/server.ts";

test("API принимает ровно одну из двух пересекающихся заявок и допускает соседнюю", async (t) => {
  const app = server().listen(0, "127.0.0.1");
  t.after(() => {
    app.close();
  });
  await once(app, "listening");
  const address = app.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api/`;
  const get = (route: string) => fetch(url + route);
  const post = (route: string, body: unknown) =>
    fetch(url + route, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    });
  async function type(duration: number) {
    const res = await post("meetings", { title: "Звонок", description: "Встреча", duration });
    assert.equal(res.status, 200);
    return (await res.json()).id;
  }
  const long = await type(60);
  const short = await type(30);
  const schedule = async (id: string) => {
    const res = await get(`slots?meetingId=${id}`);
    assert.equal(res.status, 200);
    const days = await res.json();
    assert.equal(days.length, 14);
    return days[0];
  };
  const { date, times } = await schedule(long);
  assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(times[0], "09:00");
  assert.equal(times.at(-1), "17:00");
  const requests = [
    { meetingId: short, date, time: "10:30", guest: "Ира" },
    { meetingId: long, date, time: "10:00", guest: "Иван" },
  ];
  for (const res of [
    await get("slots"),
    await get("slots?meetingId=bad"),
    await post("bookings", {}),
    await post("bookings", { ...requests[0], time: "09:11" }),
  ]) {
    assert.equal(res.status, 400);
    assert.match((await res.json()).message, /\S/);
  }
  const results = await Promise.all(requests.map((data) => post("bookings", data)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const winner = results.findIndex((r) => r.status === 200);
  const saved = await results[winner].json();
  assert.equal(typeof saved.id, "string");
  assert.deepEqual(saved, {
    ...requests[winner],
    id: saved.id,
    title: "Звонок",
    duration: winner === 0 ? 30 : 60,
  });
  assert.match((await results[1 - winner].json()).message, /занято/);
  assert.equal((await post("bookings", requests[winner])).status, 409);
  assert(!(await schedule(short)).times.includes("10:30"));
  assert(!(await schedule(long)).times.includes("10:00"));
  const adjacent = await post("bookings", { ...requests[1 - winner], time: "11:00" });
  assert.equal(adjacent.status, 200);
  const list = await get("bookings");
  assert.equal(list.status, 200);
  assert.deepEqual(await list.json(), [saved, await adjacent.json()]);
});
