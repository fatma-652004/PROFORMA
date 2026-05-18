import { test, expect } from "@playwright/test";
import { loginAs } from "./fixtures/auth";

test.describe("Gestion convocations RH", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "4", "/gestion-convocations");
  });

  test("list loads", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /Gestion des Convocations/i })
    ).toBeVisible({ timeout: 15_000 });
  });

  test("send shows Envoyée badge", async ({ page }) => {
    const sendBtn = page.getByRole("button", { name: /envoyer/i }).first();
    if ((await sendBtn.count()) === 0) {
      test.skip();
      return;
    }
    await sendBtn.click();
    await expect(page.getByText("Envoyée").first()).toBeVisible({ timeout: 10_000 });
  });
});
