import { test, expect } from "@playwright/test";

const EMAIL = process.env.E2E_EMAIL ?? "hi2@manuelo.dev";
const PASSWORD = process.env.E2E_PASSWORD ?? "Lvdp.,1980";

test.describe("RutaBrasil Admin — Login", () => {
  test("login succeeds and redirects to dashboard", async ({ page }) => {
    await page.goto("/auth/login");

    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/panel/, { timeout: 10000 });
    await expect(page.locator("h1")).toContainText(/Dashboard|Bienvenido/i);
  });

  test("sidebar shows brand logo", async ({ page }) => {
    await page.goto("/auth/login");
    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/panel/);

    const logo = page.locator('img[alt="RutaBrasil"]');
    await expect(logo).toBeVisible();
  });

  test("destinations page loads", async ({ page }) => {
    await page.goto("/auth/login");
    await page.fill('input[type="email"]', EMAIL);
    await page.fill('input[type="password"]', PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/panel/);

    await page.click('a[href*="destinos"]');
    await expect(page).toHaveURL(/destinos/);
    await expect(page.locator("h1")).toContainText("Destinos");
  });
});
