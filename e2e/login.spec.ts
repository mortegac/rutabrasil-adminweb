import { test, expect } from "@playwright/test";

test.describe("RutaBrasil Admin — Login", () => {
  test("login with hi2@manuelo.dev succeeds", async ({ page }) => {
    await page.goto("http://localhost:5173/auth/login");

    // Fill login form
    await page.fill('input[type="email"]', "hi2@manuelo.dev");
    await page.fill('input[type="password"]', "Lvdp.,1980");
    await page.click('button[type="submit"]');

    // Should redirect to dashboard
    await expect(page).toHaveURL(/\/panel/, { timeout: 10000 });
    await expect(page.locator("h1")).toContainText(/Dashboard|Bienvenido/i);
  });

  test("sidebar shows brand logo", async ({ page }) => {
    await page.goto("http://localhost:5173/auth/login");
    await page.fill('input[type="email"]', "hi2@manuelo.dev");
    await page.fill('input[type="password"]', "Lvdp.,1980");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/panel/);

    const logo = page.locator('img[alt="RutaBrasil"]');
    await expect(logo).toBeVisible();
  });

  test("destinations page loads", async ({ page }) => {
    await page.goto("http://localhost:5173/auth/login");
    await page.fill('input[type="email"]', "hi2@manuelo.dev");
    await page.fill('input[type="password"]', "Lvdp.,1980");
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/panel/);

    await page.click('a[href*="destinos"]');
    await expect(page).toHaveURL(/destinos/);
    await expect(page.locator("h1")).toContainText("Destinos");
  });
});
