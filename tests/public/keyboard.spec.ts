import { readFileSync } from 'node:fs';
import { localeConfig } from '../../src/i18n/config';
import { localePath } from '../../src/i18n/paths';
import { t } from '../../src/i18n';
import { expect, test } from '../helpers/public-browser';

const locale = localeConfig.defaultLocale;
const theme = JSON.parse(readFileSync(new URL('../../src/config/theme/theme.json', import.meta.url), 'utf8')) as {
  mode?: 'system' | 'light' | 'dark';
};

for (const [width, colorScheme, javaScriptEnabled] of [
  [340, 'light', true], [1440, 'dark', true], [340, 'light', false],
] as const) {
  test.describe(`Keyboard bypass at ${width}px, ${colorScheme}, JavaScript ${javaScriptEnabled ? 'on' : 'off'}`, () => {
    test.use({ viewport: { width, height: 900 }, colorScheme, javaScriptEnabled });

    test('first Tab reveals the skip link and Enter focuses main', async ({ page }) => {
      await page.goto(localePath(locale, '/blog/'));
      if (javaScriptEnabled) {
        const expectedTheme = theme.mode === 'light' || theme.mode === 'dark' ? theme.mode : colorScheme;
        await expect(page.locator('html')).toHaveAttribute('data-theme', expectedTheme);
      }
      const skip = page.getByRole('link', { name: t(locale).common.skipToMainContent, exact: true });
      const main = page.getByRole('main');
      await expect(skip).toHaveAttribute('href', '#main-content');
      // It remains discoverable to assistive technology while visually clipped.
      await expect(skip).toHaveCSS('width', '1px');
      await page.keyboard.press('Tab');
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport();
      expect(await skip.evaluate((link) => {
        const { x, y, width, height } = link.getBoundingClientRect();
        const top = document.elementFromPoint(x + width / 2, y + height / 2);
        return (width > 1 && height > 1) && (top === link || link.contains(top));
      }), 'The focus target must be visible above the site header').toBe(true);
      await page.keyboard.press('Enter');
      await expect(main).toBeFocused();
      await expect(page).toHaveURL(/#main-content$/);
      await page.keyboard.press('Tab');
      expect(await main.evaluate((element) => element.contains(document.activeElement))).toBe(true);
    });
  });
}
