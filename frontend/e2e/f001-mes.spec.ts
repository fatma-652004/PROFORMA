import { test, expect } from "@playwright/test";
import { loginAs } from "./fixtures/auth";

test.describe("Mes F001 directeur", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "2", "/mes-f001");
  });

  test("list page loads", async ({ page }) => {
    await expect(page.getByRole("heading", { name: /Mes formulaires F001/i })).toBeVisible({
      timeout: 15_000,
    });
  });
});
