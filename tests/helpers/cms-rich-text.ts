import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect } from './cms-browser';

// Keep the real Tina editor interaction identical across publication tests.
// This helper uses only visible UI and native keyboard events.
export async function insertRichTextLink({ page, editable, placeholder, label, href, testInfo, diagnosticName, onPhase }: {
  page: Page; editable: Locator; placeholder: string; label: string; href: string;
  testInfo: TestInfo; diagnosticName: string; onPhase: (phase: string) => void;
}) {
  onPhase('select paragraph');
  const slot = editable.getByText(placeholder, { exact: true });
  await expect(slot).toBeVisible();
  // Slate's DOM selection synchronization is asynchronous. A browser
  // Range alone does not establish that Plate has accepted the selection.
  // Tina's portaled floating toolbar is rendered only for a nonempty,
  // expanded editor selection (see use-floating-toolbar-state/hook).
  const selectionToolbar = page.locator('[role="toolbar"][class~="absolute"][class~="z-[10799]"]');
  await slot.click();
  await page.keyboard.press('Home');
  await expect(selectionToolbar).toBeHidden();
  await page.keyboard.press('Shift+End');
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(placeholder);
  await expect(selectionToolbar, 'Plate must acknowledge the selected paragraph before opening the link dialog').toBeVisible();
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(placeholder);
  onPhase('insert link');
  await page.keyboard.press('Control+k');
  const url = page.locator('input[placeholder="Paste link"]:visible');
  const display = page.locator('input[placeholder="Text to display"]:visible');
  await expect(url).toBeVisible();
  await expect(display).toBeVisible();
  // On the failed trace the native range contained the entire paragraph
  // but this field was empty. Never overwrite that evidence and then
  // accidentally insert a link at a collapsed editor selection.
  await expect(display, 'The link dialog must capture the original selected text').toHaveValue(placeholder);
  // Match the successful manual interaction: send actual keyboard
  // events to Plate's floating link inputs rather than fill(), which
  // replaces the value without the per-character keyboard lifecycle.
  await url.click();
  await url.press('Control+a');
  await url.pressSequentially(href);
  await display.click();
  await display.press('Control+a');
  await display.pressSequentially(label);
  await expect(url).toHaveValue(href);
  await expect(display).toHaveValue(label);
  const snapshot = () => page.evaluate(() => {
    const selection = window.getSelection();
    const active = document.activeElement;
    const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[placeholder="Paste link"], input[placeholder="Text to display"]'))
      .filter(input => input.getBoundingClientRect().width > 0)
      .map(input => ({ placeholder: input.placeholder, value: input.value, invalid: input.getAttribute('aria-invalid'), valid: input.validity.valid }));
    return {
      focus: { tag: active?.tagName, placeholder: active?.getAttribute('placeholder'), role: active?.getAttribute('role') },
      selection: { text: selection?.toString(), anchorTag: selection?.anchorNode?.parentElement?.tagName, focusTag: selection?.focusNode?.parentElement?.tagName },
      inputs,
      alerts: Array.from(document.querySelectorAll('[role="alert"]')).filter(el => el.getBoundingClientRect().width > 0).map(el => el.textContent?.slice(0, 250)),
      buttons: Array.from(document.querySelectorAll('button')).filter(button => button.textContent?.trim() === 'OK' && button.getBoundingClientRect().width > 0).map(button => ({ disabled: button.disabled, ariaDisabled: button.getAttribute('aria-disabled') })),
    };
  });
  const before = await snapshot();
  console.log('[rich-text] before OK: ' + JSON.stringify(before));
  await testInfo.attach(diagnosticName + '-before-confirm', { body: JSON.stringify(before, null, 2), contentType: 'application/json' });
  await page.getByRole('button', { name: 'OK', exact: true }).filter({ visible: true }).click({ timeout: 15000 });
  const after = await snapshot();
  console.log('[rich-text] after OK: ' + JSON.stringify(after));
  await testInfo.attach(diagnosticName + '-after-confirm', { body: JSON.stringify(after, null, 2), contentType: 'application/json' });
  const link = editable.getByRole('link', { name: label, exact: true });
  try {
    await expect(link).toHaveAttribute('href', href);
  } catch (error) {
    console.error('[rich-text] visible editor anchors: ' + JSON.stringify(await editable.locator('a').evaluateAll(nodes =>
      nodes.map(node => ({ text: node.textContent, href: node.getAttribute('href') })))));
    const failure = await snapshot();
    console.error('[rich-text] failed confirmation: ' + JSON.stringify(failure));
    await testInfo.attach(diagnosticName + '-failed-confirm', { body: JSON.stringify(failure, null, 2), contentType: 'application/json' });
    await testInfo.attach(diagnosticName + '-failure-screen', { body: await page.screenshot(), contentType: 'image/png' });
    throw error;
  }
  return { link, url, display };
}
