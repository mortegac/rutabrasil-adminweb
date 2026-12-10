# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: login.spec.ts >> RutaBrasil Admin — Login >> login with hi2@manuelo.dev succeeds
- Location: e2e/login.spec.ts:4:3

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: page.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('input[type="email"]')

```

# Page snapshot

```yaml
- generic [ref=e5]:
  - img "Photo" [ref=e7]
  - generic [ref=e8]:
    - generic [ref=e9]: "404"
    - generic [ref=e10]: Oops. Esta página desaparecio
    - generic [ref=e11]: Es posible que escribio mal la dirección o que la página fue movida.
    - link [ref=e12] [cursor=pointer]:
      - /url: /
      - button "Volver al Inicio" [ref=e13]
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | 
  3  | test.describe("RutaBrasil Admin — Login", () => {
  4  |   test("login with hi2@manuelo.dev succeeds", async ({ page }) => {
  5  |     await page.goto("http://localhost:5173/auth/login");
  6  | 
  7  |     // Fill login form
> 8  |     await page.fill('input[type="email"]', "hi2@manuelo.dev");
     |                ^ Error: page.fill: Test timeout of 30000ms exceeded.
  9  |     await page.fill('input[type="password"]', "Lvdp.,1980");
  10 |     await page.click('button[type="submit"]');
  11 | 
  12 |     // Should redirect to dashboard
  13 |     await expect(page).toHaveURL(/\/panel/, { timeout: 10000 });
  14 |     await expect(page.locator("h1")).toContainText(/Dashboard|Bienvenido/i);
  15 |   });
  16 | 
  17 |   test("sidebar shows brand logo", async ({ page }) => {
  18 |     await page.goto("http://localhost:5173/auth/login");
  19 |     await page.fill('input[type="email"]', "hi2@manuelo.dev");
  20 |     await page.fill('input[type="password"]', "Lvdp.,1980");
  21 |     await page.click('button[type="submit"]');
  22 |     await page.waitForURL(/\/panel/);
  23 | 
  24 |     const logo = page.locator('img[alt="RutaBrasil"]');
  25 |     await expect(logo).toBeVisible();
  26 |   });
  27 | 
  28 |   test("destinations page loads", async ({ page }) => {
  29 |     await page.goto("http://localhost:5173/auth/login");
  30 |     await page.fill('input[type="email"]', "hi2@manuelo.dev");
  31 |     await page.fill('input[type="password"]', "Lvdp.,1980");
  32 |     await page.click('button[type="submit"]');
  33 |     await page.waitForURL(/\/panel/);
  34 | 
  35 |     await page.click('a[href*="destinos"]');
  36 |     await expect(page).toHaveURL(/destinos/);
  37 |     await expect(page.locator("h1")).toContainText("Destinos");
  38 |   });
  39 | });
  40 | 
```