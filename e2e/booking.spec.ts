import { expect, type Page, test } from "@playwright/test";

async function addType(page: Page, title: string, minutes: number) {
  await page.getByLabel("Название").fill(title);
  await page.getByLabel("Описание").fill("Обсудим задачу");
  await page.getByLabel("Длительность (мин)").fill(String(minutes));
  await page.getByRole("button", { name: "Добавить тип" }).click();
  await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible();
}

function slot(page: Page, time: string) {
  return page.getByRole("button", { name: time, exact: true });
}

async function choose(page: Page, title: string, time: string, guest: string) {
  await page.goto("/");
  await page.getByRole("link", { name: /Выбрать время/ }).click();
  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.locator("button[data-date]")).toHaveCount(14);
  await slot(page, time).click();
  await page.getByLabel("Имя").fill(guest);
}

test("Общий календарь отвергает пересечение в устаревшей вкладке и допускает примыкание", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Мой календарь/ }).click();
  await expect(page.getByText("Предстоящих звонков пока нет.")).toBeVisible();
  await addType(page, "Знакомство", 30);
  await addType(page, "Разбор", 60);

  const second = await context.newPage();
  await choose(second, "Разбор", "10:00", "Борис");
  await choose(page, "Знакомство", "10:30", "Анна");
  const confirm = { name: "Подтвердить запись" };
  const success = { name: "Запись подтверждена" };
  await page.getByRole("button", confirm).click();
  await expect(page.getByRole("heading", success)).toBeVisible();

  await second.getByRole("button", confirm).click();
  await expect(second.getByRole("alert")).toContainText("Это время уже занято");
  await expect(slot(second, "10:00")).toHaveCount(0);
  await expect(slot(second, "10:30")).toHaveCount(0);
  await slot(second, "11:00").click();
  await second.getByLabel("Имя").fill("Борис");
  await second.getByRole("button", confirm).click();
  await expect(second.getByRole("heading", success)).toBeVisible();

  await page.getByRole("link", { name: /Мой календарь/ }).click();
  const calls = page.getByRole("region", { name: "Предстоящие звонки" }).getByRole("listitem");
  await expect(calls).toHaveCount(2);
  await expect(calls).toHaveText([/10:30–11:00.*Знакомство.*Анна/, /11:00–12:00.*Разбор.*Борис/]);
});
