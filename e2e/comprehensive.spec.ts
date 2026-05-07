import { test, expect } from '@playwright/test';

test.describe('Zad Muslim Web Audit', () => {
  test.beforeEach(async ({ page }) => {
    // Listen for console errors
    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.error(`[BROWSER ERROR] ${msg.text()}`);
      }
    });
    
    await page.goto('/');
    
    // Splash screen wait
    await page.waitForTimeout(3000);
  });

  test('exhaustive navigation audit', async ({ page }) => {
    // 1. Check all tabs in bottom nav
    const tabLabels = ['الرئيسية', 'القرآن', 'الصلاة', 'الأذكار', 'المزيد'];
    
    for (const label of tabLabels) {
      console.log(`Clicking tab: ${label}`);
      await page.click(`button[aria-label="${label}"]`);
      await page.waitForTimeout(500);
      // Basic check: page didn't crash
      await expect(page.locator('main')).toBeVisible();
    }

    // 2. Deep dive into "More" menu
    console.log('Testing "More" items...');
    await page.click('button[aria-label="المزيد"]');
    
    const moreItems = ['القبلة', 'الراديو القرآني', 'الإعدادات', 'أسماء الله الحسنى', 'الأهداف اليومية'];
    for (const item of moreItems) {
      console.log(`Clicking more item: ${item}`);
      await page.click(`text="${item}"`);
      await page.waitForTimeout(1000);
      
      // Check for back button and go back
      const backButton = page.locator('button:has-text("رجوع")');
      if (await backButton.isVisible()) {
        await backButton.click();
      } else {
         // Some views might be overlays or different
         console.log(`No back button found for ${item}, clicking "More" tab again`);
         await page.click('button[aria-label="المزيد"]');
      }
      await page.waitForTimeout(500);
    }
    
    console.log('Comprehensive navigation complete.');
  });
});
