// Baby shower de Nancy Emilia: la invitación de la clienta (acuarela) hecha página.
import { test, expect } from '@playwright/test';
import { abrirSobre, sinDesbordeHorizontal } from './ayudas.js';

const SLUG = 'nancy-emilia';

test('portada acuarela: su diseño, botones a ubicación y confirmación', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T12:00:00-06:00') });
  await page.goto(`/${SLUG}/`);
  await expect(page.locator('.sobre__hoja-etiqueta')).toHaveText('Baby shower');
  await abrirSobre(page);
  const portada = page.locator('.portada--acuarela');
  await expect(portada.locator('.portada__tipo')).toHaveText('Baby shower');
  await expect(portada.locator('.portada__intro')).toHaveText('Acompáñanos a celebrar la llegada de');
  await expect(page.getByRole('heading', { level: 1, name: 'Nancy Emilia' })).toBeVisible();
  await expect(portada.locator('.acuarela__nombre')).toBeVisible();
  await expect(portada.locator('.portada__fecha')).toHaveText('26.12.26');
  await expect(portada.locator('.acuarela__abeja')).toHaveCount(4);
  await expect(portada.getByRole('link', { name: 'Ubicación' })).toHaveAttribute('href', '#donde');
  await expect(portada.getByRole('link', { name: 'Confirma aquí' })).toHaveAttribute('href', '#confirmar');
  await expect(page.locator('#donde h2')).toHaveText('Te esperamos en');
  await expect(page.locator('#donde .sede__nombre')).toHaveText('Club Deportivo Colinas');
  // Primero el lugar y después cuándo.
  await expect(page.locator('#donde .sede__cuando')).toHaveText('Sábado 26 de diciembre · 4:00 p. m.');
  const orden = await page.locator('#donde .sede > *').evaluateAll((n) => n.map((x) => x.className));
  expect(orden.indexOf('sede__nombre sede__nombre--primero')).toBeLessThan(orden.indexOf('sede__cuando'));
  await expect(page.locator('.cuenta__unidad')).toHaveCount(4);
  // Solo las secciones del Esencial que pidió: sin música, mensajes ni galería.
  await expect(page.locator('[data-seccion="mensajes"], [data-seccion="galeria"], [data-seccion="cancion"]')).toHaveCount(0);
  await sinDesbordeHorizontal(page);
});

test('cupo limitado: sin enlace personal no se puede confirmar', async ({ page }) => {
  await page.goto(`/${SLUG}/`);
  await abrirSobre(page);
  await page.getByRole('link', { name: 'Confirma aquí' }).click();
  await expect(page.locator('.rsvp__solo-enlace')).toContainText('abre el enlace personal que te mandaron');
  await expect(page.locator('#confirmar form')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Confirmar asistencia' })).toHaveCount(0);
});

test('lluvia de sobres, colores claros y confirmar antes del 20 de diciembre', async ({ page }) => {
  await page.goto(`/${SLUG}/`);
  await abrirSobre(page);
  await expect(page.locator('.vestimenta__codigo')).toHaveText('Colores claros');
  await expect(page.locator('.regalos h2')).toHaveText('Lluvia de sobres');
  await expect(page.locator('.rsvp__limite')).toContainText('20 de diciembre');
});
