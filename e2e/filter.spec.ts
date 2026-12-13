import { once } from "node:events";
import { type APIRequestContext, expect, type Page, test } from "@playwright/test";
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

async function openCalendar(page: Page, request: APIRequestContext) {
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
  const filter = section.getByRole("combobox", { name: "Тип встречи" });
  const selected = filter.getByRole("option", { selected: true });
  const refresh = section.getByRole("button", { name: "Обновить" });
  const calls = section.getByRole("listitem");
  return { long, book, section, filter, selected, refresh, calls };
}

test("Владелец выбирает один из одноимённых типов и возвращает все звонки", async ({
  page,
  request,
}) => {
  const { filter, selected, refresh, calls } = await openCalendar(page, request);

  const all = [/10:00.*Олег/, /11:00.*Антон/, /12:00.*Ирина/];
  await expect(calls).toHaveText(all);
  await expect(selected).toHaveText("Все типы");
  await expect(filter.getByRole("option")).toHaveText([
    "Все типы",
    "Разбор · 30 мин",
    "Разбор · 60 мин",
    "Знакомство · 15 мин",
  ]);
  await refresh.press("Tab");
  await expect(filter).toBeFocused();
  await expect(filter).toBeInViewport({ ratio: 1 });
  await filter.selectOption({ label: "Разбор · 30 мин" });
  await expect(calls).toHaveText([/10:00.*Олег/, /12:00.*Ирина/]);
  await filter.selectOption({ label: "Разбор · 60 мин" });
  await expect(calls).toHaveText([/11:00.*Антон/]);
  await filter.selectOption({ label: "Все типы" });
  await expect(calls).toHaveText(all);
});

test("У типа без записей своё сообщение, можно выбрать другой тип", async ({ page, request }) => {
  const { section, filter, calls } = await openCalendar(page, request);
  await filter.selectOption({ label: "Знакомство · 15 мин" });
  await expect(calls).toHaveCount(0);
  await expect(section.getByText("Для этого типа встреч пока нет звонков.")).toBeVisible();
  await filter.selectOption({ label: "Разбор · 60 мин" });
  await expect(calls).toHaveText([/11:00.*Антон/]);
});

test("Обновление сохраняет тип и показывает новые записи, перезагрузка возвращает всё", async ({
  page,
  request,
}) => {
  const { long, book, filter, selected, refresh, calls } = await openCalendar(page, request);
  await filter.selectOption({ label: "Разбор · 60 мин" });
  await book(long, "09:00", "Елена");
  await refresh.click();
  await expect(calls).toHaveText([/09:00.*Елена/, /11:00.*Антон/]);
  await expect(selected).toHaveText("Разбор · 60 мин");

  await page.reload();
  await expect(selected).toHaveText("Все типы");
  await expect(calls).toHaveText([/09:00.*Елена/, /10:00.*Олег/, /11:00.*Антон/, /12:00.*Ирина/]);
});

test("При исчезновении выбранного типа из каталога видны все звонки", async ({ page, request }) => {
  const { long, filter, selected, refresh, calls } = await openCalendar(page, request);
  await filter.selectOption({ label: "Разбор · 60 мин" });
  // В API нет удаления типов. Исключаем из ответа сервера только выбранный тип.
  await page.route(
    "/api/meetings",
    async (route) => {
      const response = await route.fetch();
      const types: { id: string }[] = await response.json();
      await route.fulfill({ response, json: types.filter(({ id }) => id !== long) });
    },
    { times: 1 },
  );
  await refresh.click();
  await expect(selected).toHaveText("Все типы");
  await expect(filter.getByRole("option")).toHaveText([
    "Все типы",
    "Разбор · 30 мин",
    "Знакомство · 15 мин",
  ]);
  await expect(calls).toHaveText([/10:00.*Олег/, /11:00.*Антон/, /12:00.*Ирина/]);
});

test("После ошибки можно повторить обновление и сохранить выбранный тип", async ({
  page,
  request,
}) => {
  const { section, filter, selected, refresh, calls } = await openCalendar(page, request);
  await filter.selectOption({ label: "Разбор · 60 мин" });
  await page.route("/api/bookings", (route) => route.abort(), { times: 1 });
  await refresh.click();
  await expect(section.getByText("Не удалось загрузить записи. Повторите попытку.")).toBeVisible();
  await expect(filter).toBeDisabled();
  await expect(refresh).toBeEnabled();

  await refresh.click();
  await expect(filter).toBeEnabled();
  await expect(selected).toHaveText("Разбор · 60 мин");
  await expect(calls).toHaveText([/11:00.*Антон/]);
});

test("Владелец получает каталог один раз, новый тип сразу доступен в фильтре", async ({
  page,
  request,
}) => {
  let catalogRequests = 0;
  page.on("request", (req) => {
    if (req.method() === "GET" && new URL(req.url()).pathname === "/api/meetings") {
      catalogRequests++;
    }
  });
  const { filter, selected, calls, section } = await openCalendar(page, request);
  await filter.selectOption({ label: "Разбор · 60 мин" });
  await expect(page.getByRole("link", { name: /Знакомство/ })).toBeVisible();
  expect(catalogRequests).toBe(1);

  await page.getByLabel("Название").fill("Консультация");
  await page.getByLabel("Описание").fill("Подготовим план");
  await page.getByRole("button", { name: "Добавить тип" }).click();
  await expect(page.getByRole("link", { name: /Консультация/ })).toBeVisible();
  await expect(filter.getByRole("option", { name: "Консультация · 30 мин" })).toHaveCount(1);
  await expect(selected).toHaveText("Разбор · 60 мин");
  await expect(calls).toHaveText([/11:00.*Антон/]);

  await filter.selectOption({ label: "Консультация · 30 мин" });
  await expect(section.getByText("Для этого типа встреч пока нет звонков.")).toBeVisible();
  await section.scrollIntoViewIfNeeded();
});

test("Типы с одинаковыми названием и длительностью можно различить и выбрать", async ({
  page,
  request,
}) => {
  const { book, filter, selected, refresh, calls, section } = await openCalendar(page, request);
  await filter.selectOption({ label: "Разбор · 60 мин" });
  const response = await request.post("/api/meetings", {
    data: { title: "Разбор", description: "Другая группа", duration: 60 },
  });
  await expect(response).toBeOK();
  await book((await response.json()).id, "13:00", "Вера");

  await refresh.click();
  await expect(page.getByRole("link", { name: /Другая группа/ })).toBeVisible();
  await expect(selected).toHaveText("Разбор · 60 мин №1");
  await expect(calls).toHaveText([/11:00.*Антон/]);
  await filter.selectOption({ label: "Разбор · 60 мин №2" });
  await expect(calls).toHaveText([/13:00.*Вера/]);
  await section.scrollIntoViewIfNeeded();
});
