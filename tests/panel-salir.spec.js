// Salir del demo: quien probó el panel demo y luego recibe el suyo debe poder
// entrar a su evento sin que la sesión del demo la regrese al demo.
import { test, expect } from '@playwright/test';

test('el botón «Salir del demo» cierra la sesión del demo', async ({ page }) => {
  await page.goto('/panel/');
  await expect(page).toHaveURL(/\/panel\/app\.html/);
  await page.getByRole('button', { name: 'Salir del demo' }).first().click();
  await expect(page).toHaveURL(/\/demo\/$/);
  expect([null, 'null']).toContain(await page.evaluate(() => localStorage.getItem('ramostudio:demo:sesion')));
});

test('con la sesión del demo abierta, el enlace de otro evento pide entrar a ese evento', async ({ page }) => {
  await page.goto('/panel/');
  await expect(page).toHaveURL(/\/panel\/app\.html/);
  await page.goto('/panel/?e=xv-alicia');
  await expect(page).toHaveURL(/\/panel\/\?e=xv-alicia/);
  await expect(page.getByRole('heading', { name: 'Entren a su panel' })).toBeVisible();
});

test('en «Más» del demo también está «Salir del demo»', async ({ page }) => {
  await page.goto('/panel/');
  await expect(page).toHaveURL(/\/panel\/app\.html/);
  await page.goto('/panel/app.html#mas');
  await expect(page.locator('.mas__salir')).toHaveText('Salir del demo');
});
