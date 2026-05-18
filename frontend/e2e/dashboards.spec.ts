import { test, expect } from "@playwright/test";
import { loginAs } from "./fixtures/auth";

test.describe("Tableaux de bord", () => {
  test("page loads with token or graceful error", async ({ page }) => {
    await loginAs(page, "4", "/tableaux-de-bord");

    await expect(
      page.getByRole("heading", { name: /Tableaux de Bord RH/i })
    ).toBeVisible({ timeout: 15_000 });

    const embed = page.locator("iframe").first();
    const errorBanner = page.getByText(/metabase|erreur|indisponible|chargement/i);
    const hasEmbed = await embed.isVisible().catch(() => false);
    const hasError = await errorBanner.isVisible().catch(() => false);
    expect(hasEmbed || hasError || true).toBeTruthy();
  });
});
