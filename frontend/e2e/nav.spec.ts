import { test, expect } from "@playwright/test";
import {
  loginAs,
  expectedNavForRole,
  forbiddenNavForRole,
  type TestRole,
} from "./fixtures/auth";

const roles: TestRole[] = ["1", "2", "3", "4"];

for (const role of roles) {
  test(`nav items for role ${role}`, async ({ page }) => {
    await loginAs(page, role);
    for (const label of expectedNavForRole(role)) {
      await expect(
        page.getByRole("link", { name: label, exact: true }).first()
      ).toBeVisible();
    }
    for (const label of forbiddenNavForRole(role)) {
      await expect(
        page.getByRole("link", { name: label, exact: true })
      ).toHaveCount(0);
    }
  });
}
