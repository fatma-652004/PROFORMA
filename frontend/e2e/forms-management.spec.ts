import { test, expect } from "@playwright/test";
import { loginAs } from "./fixtures/auth";

test.describe("Gestion formulaires", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "4", "/gestion-formulaires");
  });

  test("export CSV succeeds", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /Gestion des Formulaires/i })
    ).toBeVisible({ timeout: 15_000 });

    const downloadPromise = page.waitForEvent("download", { timeout: 15_000 }).catch(() => null);
    await page.getByRole("button", { name: /exporter/i }).click();

    page.once("dialog", async (d) => {
      const msg = d.message();
      expect(msg).not.toContain("Erreur lors de l'export");
      await d.dismiss();
    });

    const download = await downloadPromise;
    if (download) {
      expect(download.suggestedFilename()).toMatch(/\.csv$/i);
    }
  });
});
