import { test, expect } from "@playwright/test";
import { loginAs } from "./fixtures/auth";

test.describe("Consultation F001 RH", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "4", "/consultation-f001");
  });

  test("consultation page loads", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /Consultation Formulaires F001/i })
    ).toBeVisible({ timeout: 15_000 });
  });

  test("accepter does not show generic error alert", async ({ page }) => {
    const accept = page.getByRole("button", { name: "Accepter" }).first();
    if ((await accept.count()) === 0) {
      test.skip();
      return;
    }
    page.once("dialog", async (dialog) => {
      const msg = dialog.message();
      expect(msg).not.toMatch(/Erreur lors de la mise à jour du statut/i);
      await dialog.dismiss();
    });
    await accept.click();
    await page.waitForTimeout(1500);
  });
});
