import { test, expect } from '@playwright/test';

const dashboardPages = [
  '/dashboard',
  '/dashboard/ventes',
  '/dashboard/achats',
  '/dashboard/pos',
  '/dashboard/produits',
  '/dashboard/stock',
  '/dashboard/inventaire',
  '/dashboard/fournisseurs',
  '/dashboard/clients',
  '/dashboard/comptabilite',
  '/dashboard/depenses',
  '/dashboard/employes',
  '/dashboard/equipe',
  '/dashboard/analytics',
  '/dashboard/parametres',
];

test('audit responsive des pages du tableau de bord', async ({ page }, testInfo) => {
  const results: Array<Record<string, unknown>> = [];

  for (const route of dashboardPages) {
    const response = await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(700);

    if (/\/auth\/login|\/login(?:\?|$)/.test(page.url())) {
      test.skip(
        true,
        'Session requise : fournir PLAYWRIGHT_STORAGE_STATE avec une session valide pour auditer les pages privées.',
      );
    }

    await page.evaluate(() => document.fonts?.ready);

    const metrics = await page.evaluate(() => {
      const viewportWidth = document.documentElement.clientWidth;
      const documentWidth = Math.max(
        document.documentElement.scrollWidth,
        document.body?.scrollWidth ?? 0,
      );
      const offenders = Array.from(document.querySelectorAll<HTMLElement>('body *'))
        .filter((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          const visible = rect.width > 0 && rect.height > 0 &&
            style.display !== 'none' && style.visibility !== 'hidden';
          const intentionalScroll = ['auto', 'scroll'].includes(style.overflowX);
          return visible && !intentionalScroll &&
            (rect.left < -1 || rect.right > viewportWidth + 1);
        })
        .slice(0, 30)
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return {
            tag: element.tagName.toLowerCase(),
            selector: element.id ? `#${element.id}` :
              element.className && typeof element.className === 'string'
                ? `.${element.className.trim().split(/\\s+/).slice(0, 2).join('.')}`
                : element.tagName.toLowerCase(),
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            overflowX: getComputedStyle(element).overflowX,
          };
        });

      return {
        viewportWidth,
        documentWidth,
        horizontalOverflow: documentWidth > viewportWidth + 1,
        offenders,
      };
    });

    const result = { route, status: response?.status() ?? null, url: page.url(), ...metrics };
    results.push(result);

    await page.screenshot({
      path: testInfo.outputPath(`${route.replace(/[^a-z0-9]+/gi, '-') || 'home'}.png`),
      fullPage: true,
    });
  }

  await testInfo.attach('responsive-audit.json', {
    body: Buffer.from(JSON.stringify({ viewport: testInfo.project.name, results }, null, 2)),
    contentType: 'application/json',
  });

  const overflowPages = results.filter((result) => result.horizontalOverflow);
  expect(
    overflowPages,
    `Débordements horizontaux détectés : ${overflowPages.map((result) => result.route).join(', ')}. Consulter responsive-audit.json et les captures.`,
  ).toEqual([]);
});
