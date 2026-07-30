import { expect, test, type Page } from '@playwright/test';

type AuditIssue = {
  element: string;
  reason: string;
};

async function waitForApp(page: Page, route: string) {
  await page.goto(route);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('body')).toBeVisible();
}

test.describe('automated accessibility audit', () => {
  for (const route of ['/', '/more', '/privacy-policy']) {
  test(`${route} has accessible controls and WCAG AA text contrast`, async ({ page }) => {
    await waitForApp(page, route);

    const issues = await page.evaluate(() => {
      const findings: AuditIssue[] = [];
      const visible = (element: Element) => {
        const style = getComputedStyle(element);
        const box = element.getBoundingClientRect();
        return (
          style.display !== 'none' &&
          style.visibility !== 'hidden' &&
          Number(style.opacity) > 0 &&
          box.width > 0 &&
          box.height > 0
        );
      };
      const label = (element: Element) =>
        element.getAttribute('aria-label')?.trim() ||
        element.getAttribute('title')?.trim() ||
        element.textContent?.trim() ||
        '';
      const describe = (element: Element) => {
        const id = element.id ? `#${element.id}` : '';
        const testId = element.getAttribute('data-testid');
        return `${element.tagName.toLowerCase()}${id}${testId ? `[data-testid="${testId}"]` : ''}`;
      };
      const parseColor = (value: string) => {
        const parts = value.match(/[\d.]+/g)?.map(Number) ?? [];
        return { r: parts[0] ?? 0, g: parts[1] ?? 0, b: parts[2] ?? 0, a: parts[3] ?? 1 };
      };
      const composite = (
        foreground: ReturnType<typeof parseColor>,
        background: ReturnType<typeof parseColor>,
      ) => ({
        r: foreground.r * foreground.a + background.r * (1 - foreground.a),
        g: foreground.g * foreground.a + background.g * (1 - foreground.a),
        b: foreground.b * foreground.a + background.b * (1 - foreground.a),
        a: 1,
      });
      const backgroundFor = (element: Element) => {
        let current: Element | null = element;
        let color = parseColor('rgb(255, 255, 255)');
        const layers: ReturnType<typeof parseColor>[] = [];
        while (current) {
          const candidate = parseColor(getComputedStyle(current).backgroundColor);
          if (candidate.a > 0) layers.push(candidate);
          current = current.parentElement;
        }
        for (let index = layers.length - 1; index >= 0; index -= 1) {
          color = composite(layers[index], color);
        }
        return color;
      };
      const luminance = ({ r, g, b }: ReturnType<typeof parseColor>) => {
        const channel = (value: number) => {
          const normalized = value / 255;
          return normalized <= 0.04045
            ? normalized / 12.92
            : ((normalized + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
      };
      const ratio = (
        foreground: ReturnType<typeof parseColor>,
        background: ReturnType<typeof parseColor>,
      ) => {
        const lighter = Math.max(luminance(foreground), luminance(background));
        const darker = Math.min(luminance(foreground), luminance(background));
        return (lighter + 0.05) / (darker + 0.05);
      };

      document
        .querySelectorAll('button, a, input, select, textarea, [role="button"], [role="link"]')
        .forEach((element) => {
          if (visible(element) && !label(element)) {
            findings.push({ element: describe(element), reason: 'Interactive control has no accessible name' });
          }
        });

      document.querySelectorAll('p, span, h1, h2, h3, h4, h5, h6, label, button, a').forEach((element) => {
        const text = element.textContent?.trim();
        if (!text || !visible(element) || element.children.length > 0) return;
        const style = getComputedStyle(element);
        const foreground = composite(parseColor(style.color), backgroundFor(element));
        const background = backgroundFor(element);
        const fontSize = Number.parseFloat(style.fontSize);
        const fontWeight = Number.parseInt(style.fontWeight, 10) || 400;
        const largeText = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
        const minimum = largeText ? 3 : 4.5;
        const actual = ratio(foreground, background);
        if (actual + 0.01 < minimum) {
          findings.push({
            element: describe(element),
            reason: `Text contrast ${actual.toFixed(2)}:1 is below ${minimum}:1 (${text.slice(0, 60)})`,
          });
        }
      });

      return findings;
    });

    expect(issues, issues.map((issue) => `${issue.element}: ${issue.reason}`).join('\n')).toEqual([]);
  });
  }
});
