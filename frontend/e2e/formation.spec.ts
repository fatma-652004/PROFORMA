import { test, expect } from "@playwright/test";
import { loginAs } from "./fixtures/auth";

test.describe("Plan de formation", () => {
  test("RH formation page loads", async ({ page }) => {
    await loginAs(page, "4", "/formation");
    await expect(
      page.getByRole("heading", { name: /Plan de Formation/i })
    ).toBeVisible({ timeout: 15_000 });
  });
});
