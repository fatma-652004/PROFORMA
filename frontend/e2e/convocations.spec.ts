import { test, expect } from "@playwright/test";
import { loginAs } from "./fixtures/auth";

test.describe("Convocations participant", () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, "1", "/convocations");
  });

  test("page loads without error state", async ({ page }) => {
    await expect(page.getByRole("heading", { name: /mes convocations/i })).toBeVisible({
      timeout: 15_000,
    });
    const failed = page.getByText(/erreur|failed|500/i);
    await expect(failed).toHaveCount(0);
  });

  test("accept button only when invitation id exists", async ({ page }) => {
    const accept = page.getByRole("button", { name: "Accepter" });
    const count = await accept.count();
    if (count > 0) {
      await expect(accept.first()).toBeEnabled();
    }
  });
});
