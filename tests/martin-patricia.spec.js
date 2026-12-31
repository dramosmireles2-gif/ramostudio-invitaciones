// Boda de Martín & Patricia (base en proceso): su paleta, fecha, lugar y la
// confirmación por familia ya funcionan; lo que falta de la pareja dice «Por confirmar».
import { test, expect } from '@playwright/test';
import { abrirSobre, codigoPrueba, sinDesbordeHorizontal } from './ayudas.js';

const SLUG = 'martin-patricia';

test('base: nombres, fecha, lugar y confirmación con enlace', async ({ page }) => {
  const d = Buffer.from(JSON.stringify({ n: 'Familia Prueba', p: 4 })).toString('base64url');
  await page.goto(`/${SLUG}/?f=${codigoPrueba()}&d=${d}`);
  await expect(page.locator('.sobre__nombres')).toHaveText('Martín & Patricia');
  await abrirSobre(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Martín & Patricia' })).toBeVisible();
  await expect(page.locator('.portada__fecha')).toHaveText(/sábado 13 de marzo de 2027/i);
  await expect(page.getByText('Jardín de Fiestas Equus')).toBeVisible();
  await expect(page.locator('.calendario__pie')).toHaveText('Sábado 13');
  await expect(page.locator('#confirmar .rsvp__pases')).toHaveText('Tenemos 4 lugares reservados para ustedes.');
  await sinDesbordeHorizontal(page);
});
