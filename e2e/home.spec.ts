import { expect, test } from "@playwright/test";

test("Гость переходит с главной страницы к выбору времени", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Запланируйте звонок" })).toBeVisible();
  await page.getByRole("link", { name: /Выбрать время/ }).click();
  await expect(page).toHaveURL("/#booking");
});
