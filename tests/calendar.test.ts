import assert from "node:assert/strict";
import test from "node:test";
import { calendar } from "../src/calendar.ts";

const today = () => new Date("2026-12-31T12:00:00+03:00");
const calendarForTest = () => calendar({ now: today });
const intro = { title: "Знакомство", description: "Обсудим задачу", duration: 30 };
test("Время занято для всех типов, соседние слоты допустимы", () => {
  const c = calendarForTest();
  const a = c.createMeeting(intro);
  const b = c.createMeeting({ ...intro, title: "Разбор", duration: 60 });
  const days = c.slots(a.id);
  assert.equal(days.length, 14);
  assert.equal(days[0].date, "2027-01-01");
  assert.equal(days[13].date, "2027-01-14");
  assert.equal(days[0].times.at(-1), "17:30");
  const request = { meetingId: a.id, date: days[0].date, time: "10:30", guest: "Лена" };
  c.book(request);
  assert.throws(() => c.book({ ...request, time: "10:00", meetingId: b.id }), { status: 409 });
  assert.throws(() => c.book(request), { status: 409 });
  const times = c.slots(b.id)[0].times;
  assert(!times.includes("10:00"));
  assert(!times.includes("10:30"));
  assert(times.includes("11:00"));
  c.book({ ...request, time: "11:00", meetingId: b.id });
  c.book({ ...request, time: "09:00", meetingId: b.id });
  assert.deepEqual(
    c.upcoming().map((b) => b.time),
    ["09:00", "10:30", "11:00"],
  );
});
test("Окно сдвигается по московскому времени, прошлые звонки скрываются", () => {
  let current = new Date("2026-12-31T20:59Z");
  const c = calendar({ now: () => current });
  const a = c.createMeeting(intro);
  const data = { date: "2027-01-01", time: "10:00", guest: "Ника", meetingId: a.id };
  c.book(data);
  current = new Date("2026-12-31T21:00Z");
  assert.equal(c.slots(a.id)[0].date, "2027-01-02");
  assert.throws(() => c.book({ ...data, time: "11:00" }), { status: 400 });
  assert.equal(c.upcoming().length, 1);
  current = new Date("2027-01-01T10:01+03:00");
  assert.equal(c.upcoming().length, 0);
});
test("Нельзя записаться вне сетки, дня или окна", () => {
  const c = calendarForTest();
  assert.throws(() => c.createMeeting({ ...intro, title: " " }), { status: 400 });
  assert.throws(() => c.createMeeting({ ...intro, duration: -1 }), { status: 400 });
  const a = c.createMeeting(intro);
  const data = { date: "2027-01-01", time: "10:00", guest: "Ника", meetingId: a.id };
  for (const bad of [
    { date: "2027-01-15" },
    { time: "18:00" },
    { time: "10:03" },
    { guest: " " },
    { meetingId: "?" },
  ]) {
    assert.throws(() => c.book({ ...data, ...bad }), { status: 400 });
  }
  assert.equal(c.upcoming().length, 0);
});
