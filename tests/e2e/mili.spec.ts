import { expect, test } from '@playwright/test';

test('Mili E2E: fast entry, offline reload, modo discreto, XSS guard, zero PII, responsive 320px', async ({
  page,
  context,
}) => {
  const externalRequests: string[] = [];
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('request', (req) => {
    const url = req.url();
    if (
      !url.startsWith('http://127.0.0.1:4173') &&
      !url.startsWith('blob:') &&
      !url.startsWith('data:')
    ) {
      externalRequests.push(url);
    }
  });

  // Mock DolarApi cleanly
  await page.route('https://ve.dolarapi.com/v1/dolares/oficial', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        fuente: 'oficial',
        nombre: 'Oficial',
        promedio: 52.5,
        venta: 52.5,
        compra: null,
        fechaActualizacion: '2026-12-27T12:00:00Z',
        moneda: 'USD',
      }),
    });
  });

  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  await expect(page.getByText('Tu libretica está lista')).toBeVisible();

  // Check no horizontal overflow at 320px (NFR-23)
  const overflow320 = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow320).toBe(false);

  // Quick sync BCV rate via mocked DolarApi (US-02)
  await page.getByRole('button', { name: 'Actualizar tasa BCV' }).click();
  await expect(page.getByText(/52,5000/)).toBeVisible();
  await page.getByRole('button', { name: 'Aplicar tasa' }).click();
  await expect(page.getByText('Tasa BCV actualizada.')).toBeVisible();

  // Record movement with XSS payload in nota (T-02, NFR-12)
  await page.getByRole('button', { name: 'Anotar movimiento' }).click();
  await page.getByRole('textbox', { name: 'Monto' }).fill('525,00');
  await page.getByLabel('Nota (opcional)').fill('<script>window.__xss=1</script>');
  await page.getByRole('button', { name: 'Guardar gasto' }).click();
  await expect(page.getByText('Gasto anotado.')).toBeVisible();
  await expect(page.getByText('-$10,00').first()).toBeVisible();

  // Verify zero XSS execution
  const xssTriggered = await page.evaluate(() =>
    Boolean((window as unknown as { __xss?: number }).__xss),
  );
  expect(xssTriggered).toBe(false);

  // Toggle modo discreto (US-16, NFR-16)
  await page.getByRole('button', { name: 'Ocultar montos' }).click();
  await expect(page.getByText('-$10,00')).toHaveCount(0);
  await expect(page.getByText('Monto oculto').first()).toBeAttached();

  // Zero unauthorized external calls (NFR-10)
  for (const url of externalRequests) {
    expect(url).toBe('https://ve.dolarapi.com/v1/dolares/oficial');
  }

  // Test offline reload resilience (NFR-06)
  await page.waitForTimeout(800);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Mili')).toBeVisible();
  await expect(page.getByText('Monto oculto').first()).toBeAttached();
  await context.setOffline(false);

  expect(consoleErrors).toEqual([]);
});
