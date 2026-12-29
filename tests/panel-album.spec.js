// Álbum con retos en el panel de los novios (demo): marcador, QR de cada mesa
// y ocultar una foto (deja de verse y de contar).
import { test, expect } from '@playwright/test';

test('los novios ven el marcador, el QR de una mesa y ocultan una foto', async ({ page }) => {
  await page.goto('/panel/?e=mariana-diego');
  await page.waitForURL('**/panel/app.html**');
  await page.goto('/panel/app.html#mas');
  await page.getByRole('link', { name: /Álbum con retos/ }).click();
  const marcador = page.locator('.album-panel__marcador li');
  await expect(marcador.first()).toContainText('Mesa 7');
  await expect(marcador.first()).toContainText('160');

  await page.locator('.album-panel__mesas summary').click();
  await page.locator('.album-panel__mesas').getByRole('button', { name: 'Mesa 7', exact: true }).click();
  await expect(page.getByRole('img', { name: 'QR de la Mesa 7' })).toBeVisible();
  await expect(page.locator('.bottom-sheet')).toContainText('/album/?e=mariana-diego&m=mesa_07');
  await page.locator('[data-cerrar]').click();

  // La foto del baile de la Mesa 7 (80 puntos) se oculta.
  await page.getByRole('button', { name: 'El mejor paso de baile, Mesa 7' }).click();
  await page.getByRole('button', { name: 'Ocultar del álbum' }).click();
  await expect(marcador.first()).toContainText('Mesa 3');
  await expect(page.locator('.album-panel__marcador')).toContainText('80');
  await page.screenshot({ path: 'test-results/capturas/escritorio-41-panel-album.png', fullPage: true });
});
