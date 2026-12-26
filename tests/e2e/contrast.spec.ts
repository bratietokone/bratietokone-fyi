import type { Locator, Page } from '@playwright/test';
import sharp from 'sharp';
import { expect, test } from '../helpers/public-browser';

type RGB = [number, number, number];
const luminance = (rgb: RGB) => rgb.reduce((sum, channel, index) => {
  const s = channel / 255;
  return sum + [0.2126, 0.7152, 0.0722][index]! *
    (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
}, 0);

function ratio(first: RGB, second: RGB) {
  const [a, b] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

async function textContrast(locator: Locator, label: string, minimum: number) {
  await expect(locator).toBeVisible();
  const colors = await locator.evaluate((element) => {
    let background = '';
    for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
      const css = getComputedStyle(ancestor);
      if (css.opacity !== '1' || css.mixBlendMode !== 'normal' || css.filter !== 'none') {
        throw new Error('Cannot infer solid text backdrop through ' + ancestor.tagName);
      }
      if (!background) {
        if (css.backgroundImage !== 'none') throw new Error('Image or gradient behind contrast sample');
        if (css.backgroundColor !== 'rgba(0, 0, 0, 0)') background = css.backgroundColor;
      }
    }
    // Convert browser-computed RGB and OKLCH colors to the same sRGB space.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { colorSpace: 'srgb' });
    if (!context) throw new Error('Cannot sample computed contrast colors');
    const srgb = (value: string): RGB => {
      if (!CSS.supports('color', value)) throw new Error('Unsupported or missing color: ' + value);
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      if (a !== 255) throw new Error('Expected an opaque computed color, got ' + value);
      return [r!, g!, b!];
    };
    return { foreground: srgb(getComputedStyle(element).color), background: srgb(background) };
  });
  const result = ratio(colors.foreground, colors.background);
  test.info().annotations.push({ type: 'contrast', description: label + ': ' + result.toFixed(2) });
  expect(result, label + ' ' + JSON.stringify(colors)).toBeGreaterThanOrEqual(minimum);
}

async function pixel(page: Page, x: number, y: number): Promise<RGB> {
  const data = await sharp(await page.screenshot({
    clip: { x, y, width: 1, height: 1 }, animations: 'disabled', scale: 'css',
  })).removeAlpha().raw().toBuffer();
  return [data[0]!, data[1]!, data[2]!];
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(colorScheme + ' fixed reference contrast', () => {
    test.use({ colorScheme, viewport: { width: 1440, height: 900 } });

    test('solid Blog and Services text meets its contrast minimum', async ({ page }) => {
      await page.goto('/blog/');
      await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
      const main = page.getByRole('main');
      await textContrast(main.getByRole('heading', { level: 1 }), 'Blog title', 3);
      await textContrast(main.getByText('Articles and news, newest first.', { exact: true }), 'Blog subtitle', 4.5);
      await textContrast(main.getByRole('link', { name: 'RSS feed', exact: true }), 'RSS link', 4.5);
      await page.goto('/services/');
      await textContrast(main.getByText('Services and technical areas covered by bratietokone.fyi.', { exact: true }), 'Services introduction', 4.5);
    });

    for (const width of [390, 1440]) {
      test(`the keyboard theme button has a contrasting outline at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/blog/');
        await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        const button = page.getByRole('banner').getByRole('button', { name: 'Toggle light and dark theme' });
        const box = await button.boundingBox();
        if (!box) throw new Error('Theme button is not visible');
        // At the center of the straight top edge, avoid the rounded corners.
        const x = Math.floor(box.x + box.width / 2);
        const y = Math.floor(box.y) - 3;
        const before = await pixel(page, x, y);
        for (let stop = 0; stop < 20; stop++) {
          await page.keyboard.press('Tab');
          if (await button.evaluate((element) => element === document.activeElement)) break;
        }
        await expect(button).toBeFocused();
        await expect(button).toHaveCSS('outline-width', '2px');
        await expect(button).toHaveCSS('outline-offset', '2px');
        const outline = await pixel(page, x, y);
        const adjacent = await pixel(page, x, y - 2);
        const result = Math.min(ratio(outline, before), ratio(outline, adjacent));
        test.info().annotations.push({ type: 'contrast', description: 'Theme focus: ' + result.toFixed(2) });
        expect(result, 'Theme focus outline versus the rendered adjacent header').toBeGreaterThanOrEqual(3);
      });
    }
  });
}
