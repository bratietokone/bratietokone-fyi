import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect } from './cms-browser';

// slate-react@0.114.2 applies native selectionchange through a 0ms debounce
// and a 100ms throttle (Editable, onDOMSelectionChange). A visible floating
// toolbar can describe an intermediate drag range, not the final range.
// Observe the exact native selection through a quiet window longer than
// the throttle; restart the observation on selectionchange or range change.
// No editor mutations, fixed sleeps, or repeated input attempts.
async function waitForSettledSelection(editable: Locator, expected: string) {
  const state = await editable.evaluate((element, expectedText) => new Promise<{
    settled: boolean; text: string; focused: boolean; changes: number;
  }>(resolve => {
    const quietWindowMs = 200;
    const deadline = performance.now() + 5000;
    let lastChange = performance.now();
    let changes = 0;
    let previous: { anchor: Node | null; focus: Node | null; start: number; end: number } | undefined;
    const onChange = () => { lastChange = performance.now(); changes += 1; };
    document.addEventListener('selectionchange', onChange);
    const observe = () => {
      const now = performance.now();
      const selection = window.getSelection();
      const focused = document.activeElement === element;
      const text = selection?.toString() ?? '';
      const inside = !!selection?.anchorNode && !!selection.focusNode &&
        element.contains(selection.anchorNode) && element.contains(selection.focusNode);
      const current = { anchor: selection?.anchorNode ?? null, focus: selection?.focusNode ?? null,
        start: selection?.anchorOffset ?? -1, end: selection?.focusOffset ?? -1 };
      if (!previous || current.anchor !== previous.anchor || current.focus !== previous.focus ||
        current.start !== previous.start || current.end !== previous.end) {
        lastChange = now;
        previous = current;
      }
      const exact = focused && inside && text === expectedText &&
        selection?.isCollapsed === (expectedText.length === 0);
      if (!exact) lastChange = now;
      const settled = exact && now - lastChange >= quietWindowMs;
      if (settled || now >= deadline) {
        document.removeEventListener('selectionchange', onChange);
        resolve({ settled, text, focused, changes });
      } else {
        requestAnimationFrame(observe);
      }
    };
    requestAnimationFrame(observe);
  }), expected);
  expect(state.settled, 'Native selection must stay exact and focused across Slate selectionchange throttle: ' + JSON.stringify(state)).toBe(true);
}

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
  // Use native pointer selection, as in the successful manual test.
  // Read only the glyph geometry; never set a DOM or Slate range directly.
  await slot.scrollIntoViewIfNeeded();
  await slot.click();
  await expect(editable).toBeFocused();
  await waitForSettledSelection(editable, '');
  await expect(selectionToolbar).toBeHidden();
  const bounds = await slot.evaluate((element, expected) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode as Text;
      if (node.data.length) nodes.push(node);
    }
    if (!nodes.length || nodes.map(node => node.data).join('') !== expected) {
      throw new Error('Expected the exact plain-text test paragraph');
    }
    const range = document.createRange();
    range.setStart(nodes[0], 0);
    const last = nodes[nodes.length - 1];
    range.setEnd(last, last.length);
    const rects = Array.from(range.getClientRects()).filter(rect => rect.width > 0 && rect.height > 0);
    if (!rects.length) throw new Error('No visible text geometry');
    const first = rects[0];
    const end = rects[rects.length - 1];
    return { start: { x: first.left + 0.25, y: first.top + first.height / 2 },
      end: { x: end.right - 0.25, y: end.top + end.height / 2 } };
  }, placeholder);
  await page.mouse.move(bounds.start.x, bounds.start.y);
  await page.mouse.down();
  try {
    await page.mouse.move(bounds.end.x, bounds.end.y, { steps: 12 });
  } finally {
    await page.mouse.up();
  }
  try {
    await waitForSettledSelection(editable, placeholder);
    await expect(selectionToolbar, 'Plate must acknowledge the selected paragraph before opening the link dialog').toBeVisible();
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(placeholder);
  } catch (error) {
    const state = await page.evaluate(() => ({
      selection: window.getSelection()?.toString(),
      activeRole: document.activeElement?.getAttribute('role'),
      activeContentEditable: document.activeElement?.getAttribute('contenteditable'),
      toolbars: Array.from(document.querySelectorAll('[role="toolbar"]')).map(el => ({
        classes: el.getAttribute('class'), visible: el.getBoundingClientRect().width > 0,
      })),
    }));
    console.error('[rich-text] selection readiness: ' + JSON.stringify(state));
    await testInfo.attach(diagnosticName + '-selection-state', { body: JSON.stringify(state, null, 2), contentType: 'application/json' });
    await testInfo.attach(diagnosticName + '-selection-screen', { body: await page.screenshot(), contentType: 'image/png' });
    throw error;
  }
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
