import { randomUUID } from "node:crypto";
import type { Booking, Day, Meeting } from "../web/sdk/types.gen.ts";

export class CalendarError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function text(value: unknown, label: string, max: number) {
  if (typeof value !== "string" || !value.trim() || Array.from(value).length > max) {
    throw new CalendarError(`${label} — от 1 до ${max} символов`);
  }
  return value.trim();
}

function minutes(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}
function formatTime(value: number) {
  return [Math.floor(value / 60), value % 60].map((n) => String(n).padStart(2, "0")).join(":");
}

const from = 1;
const open = 9 * 60;
const close = 18 * 60;
const step = 30;

export function calendar({ now = () => new Date() } = {}) {
  const bookings: Booking[] = [];
  const meetings: Meeting[] = [];
  function createMeeting(input: unknown): Meeting {
    if (
      !input ||
      typeof input !== "object" ||
      !("title" in input) ||
      !("description" in input) ||
      !("duration" in input)
    ) {
      throw new CalendarError("Заполните все поля типа встречи");
    }
    const title = text(input.title, "Название", 80);
    const description = text(input.description, "Описание", 400);
    const duration = input.duration;
    if (
      typeof duration !== "number" ||
      !Number.isInteger(duration) ||
      duration < 1 ||
      duration > 540
    ) {
      throw new CalendarError("Укажите целое число минут от 1 до 540");
    }
    const meeting = { id: randomUUID(), title, description, duration };
    meetings.push(meeting);
    return meeting;
  }

  function findMeeting(id: unknown) {
    const meeting = meetings.find((m) => m.id === id);
    if (!meeting) throw new CalendarError("Тип встречи не найден");
    return meeting;
  }
  function days() {
    const moscow = now().getTime() + 3 * 3600000;
    return Array.from({ length: 14 }, (_, i) =>
      new Date(moscow + (from + i) * 86400000).toISOString().slice(0, 10),
    );
  }
  function starts(duration: number) {
    const grid: number[] = [];
    for (let start = open; start + duration <= close; start += step) grid.push(start);
    return grid;
  }
  function free(date: string, start: number, duration: number) {
    return !bookings.some((b) => {
      if (b.date !== date) return false;
      const existing = minutes(b.time);
      return start < existing + b.duration && existing < start + duration;
    });
  }
  function slots(id: unknown): Day[] {
    const { duration } = findMeeting(id);
    const grid = starts(duration);
    return days().map((date) => ({
      date,
      times: grid.filter((start) => free(date, start, duration)).map(formatTime),
    }));
  }
  function book(input: unknown): Booking {
    if (
      !input ||
      typeof input !== "object" ||
      !("meetingId" in input) ||
      !("date" in input) ||
      !("time" in input) ||
      !("guest" in input)
    )
      throw new CalendarError("Заполните все поля записи");
    const { date, time } = input;
    const { id: meetingId, title, duration } = findMeeting(input.meetingId);
    const guest = text(input.guest, "Имя", 60);
    if (
      typeof date !== "string" ||
      !days().includes(date) ||
      typeof time !== "string" ||
      !starts(duration).map(formatTime).includes(time)
    )
      throw new CalendarError("Выберите дату и время из расписания");
    // Один процесс. Между повторной проверкой и добавлением нет асинхронных операций.
    if (!free(date, minutes(time), duration))
      throw new CalendarError("Это время уже занято. Выберите другой слот.", 409);
    const booking = { id: randomUUID(), meetingId, date, time, guest, title, duration };
    bookings.push(booking);
    return booking;
  }
  function upcoming() {
    const current = now().getTime();
    const timestamp = (b: Booking) => Date.parse(`${b.date}T${b.time}:00+03:00`);
    return bookings
      .filter((b) => timestamp(b) > current)
      .sort((a, b) => timestamp(a) - timestamp(b));
  }
  return { createMeeting, listMeetings: () => meetings.slice(), slots, book, upcoming };
}
