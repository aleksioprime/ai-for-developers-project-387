import { once } from "node:events";
import { expect, test } from "@playwright/test";
import { server } from "../src/server.ts";

test.use({
  viewport: { width: 360, height: 800 },
  // biome-ignore lint/correctness/noEmptyPattern: Playwright требует деструктуризацию даже без зависимостей.
  baseURL: async ({}, use) => {
    const app = server().listen(0, "127.0.0.1");
    try {
      await once(app, "listening");
      const address = app.address();
      if (!address || typeof address === "string") throw Error("Нет порта сервера");
      await use(`http://127.0.0.1:${address.port}`);
    } finally {
      app.close();
    }
  },
});

test("Владелец выбирает один из одноимённых типов и возвращает все звонки", async ({
  page,
  request,
}) => {
  async function addType(title: string, duration: number) {
    const response = await request.post("/api/meetings", {
      data: { title, description: "Обсудим задачу", duration },
    });
    await expect(response).toBeOK();
    return (await response.json()).id;
  }
  const short = await addType("Разбор", 30);
  const long = await addType("Разбор", 60);
  await addType("Знакомство", 15);
  const slots = await request.get(`/api/slots?meetingId=${short}`);
  const { date } = (await slots.json())[1];
  async function book(meetingId: string, time: string, guest: string) {
    const response = await request.post("/api/bookings", {
      data: { meetingId, date, time, guest },
    });
    await expect(response).toBeOK();
  }
  await book(short, "12:00", "Ирина");
  await book(long, "11:00", "Антон");
  await book(short, "10:00", "Олег");

  await page.goto("/#owner");
  const section = page.getByRole("region", { name: "Предстоящие звонки" });
  const calls = section.getByRole("listitem");
  const all = [/10:00.*Олег/, /11:00.*Антон/, /12:00.*Ирина/];
  await expect(calls).toHaveText(all);
  const filter = section.getByRole("combobox", { name: "Тип встречи" });
  await expect(filter.getByRole("option", { selected: true })).toHaveText("Все типы");
  await expect(filter.getByRole("option")).toHaveText([
    "Все типы",
    "Разбор · 30 мин",
    "Разбор · 60 мин",
    "Знакомство · 15 мин",
  ]);
  await section.getByRole("button", { name: "Обновить" }).press("Tab");
  await expect(filter).toBeFocused();
  await expect(filter).toBeInViewport({ ratio: 1 });
  await filter.selectOption({ label: "Разбор · 30 мин" });
  await expect(calls).toHaveText([/10:00.*Олег/, /12:00.*Ирина/]);
  await filter.selectOption({ label: "Разбор · 60 мин" });
  await expect(calls).toHaveText([/11:00.*Антон/]);
  await filter.selectOption({ label: "Все типы" });
  await expect(calls).toHaveText(all);
});
