// Boda de Ale & Os (base en proceso): su paleta, la fecha y la confirmación por
// familia ya funcionan; lo que falta de la pareja dice «Por confirmar».
import { test, expect } from '@playwright/test';
import { abrirSobre, codigoPrueba, sinDesbordeHorizontal } from './ayudas.js';

const SLUG = 'ale-os';

test('base: nombres, fecha, calendario sin hora y confirmación con enlace', async ({ page }) => {
  const d = Buffer.from(JSON.stringify({ n: 'Familia Prueba', p: 4 })).toString('base64url');
  await page.goto(`/${SLUG}/?f=${codigoPrueba()}&d=${d}`);
  await expect(page.locator('.sobre__nombres')).toHaveText('Ale & Os');
  await abrirSobre(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Ale & Os' })).toBeVisible();
  await expect(page.locator('.portada__fecha')).toHaveText(/sábado 1 de mayo de 2027/i);
  // Sin hora todavía: el calendario no deja un «·» suelto.
  await expect(page.locator('.calendario__pie')).toHaveText('Sábado 1');
  await expect(page.locator('#confirmar .rsvp__pases')).toHaveText('Tenemos 4 lugares reservados para ustedes.');
  await sinDesbordeHorizontal(page);
});
