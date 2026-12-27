// XV años de Alicia: programa, avisos de la familia, vestimenta, regalos y
// confirmación con el nombre completo de cada persona que asiste.
import { test, expect } from '@playwright/test';
import { abrirSobre, codigoPrueba, sinDesbordeHorizontal } from './ayudas.js';

const SLUG = 'xv-alicia';
const enlace = (codigo, nombre, pases) =>
  `/${SLUG}/?f=${codigo}&d=${Buffer.from(JSON.stringify({ n: nombre, p: pases })).toString('base64url')}`;

test('programa, avisos, vestimenta y regalos con los textos de la familia', async ({ page }) => {
  await page.goto(`/${SLUG}/`);
  await abrirSobre(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Alicia' })).toBeVisible();
  await expect(page.locator('.portada__nombre-completo')).toHaveText('Olga Alicia Rodríguez Balderas');
  await expect(page.locator('.menciones .ev-etiqueta')).toHaveText(['Mis papás', 'Mis padrinos']);
  await expect(page.locator('.menciones__nombre')).toHaveCount(4);
  await expect(page.locator('.portada__foto img')).toBeVisible();
  await expect(page.locator('.galeria__foto img')).toHaveCount(7);
  await expect(page.locator('.mensajes .ev-titulo')).toHaveText('Unas palabras para Alicia');
  await expect(page.locator('a[href*="calendar.google.com"]').first()).toHaveAttribute('href', /text=XV\+a%C3%B1os\+de\+Alicia/);
  const programa = page.locator('.programa__momento');
  await expect(programa).toHaveCount(6);
  await expect(programa.nth(2)).toContainText('8:30 p. m.');
  await expect(programa.nth(2)).toContainText('Entrada y presentación de Alicia');
  await expect(programa.nth(2)).toHaveClass(/programa__momento--destacado/);
  await expect(page.locator('.aviso__titulo')).toHaveText(['Puntualidad', 'Niños menores de 6 años']);
  await expect(page.locator('.aviso').nth(1).locator('.aviso__texto')).toHaveCount(2);
  await expect(page.locator('.aviso').nth(1).locator('.aviso__cierre')).toHaveText('Agradecemos mucho su comprensión y cooperación.');
  await expect(page.locator('.aviso__icono')).toHaveCount(2);
  await expect(page.locator('.vestimenta__codigo')).toHaveText('Cóctel formal');
  await expect(page.locator('.vestimenta__nota')).toContainText('reservar el color azul');
  await expect(page.locator('.regalos h2')).toHaveText('Mesa de regalos y lluvia de sobres');
  await expect(page.getByRole('link', { name: 'Ver mesa en Amazon' })).toHaveAttribute('href', /amazon\.com\.mx\/registries/);
  await expect(page.getByRole('button', { name: 'Copiar cuenta' })).toBeVisible();
  await expect(page.locator('.regalos__cierre')).toContainText('¡Muchas gracias');
  await sinDesbordeHorizontal(page);
});

test('sin enlace personal no se confirma (lugares asignados)', async ({ page }) => {
  await page.goto(`/${SLUG}/`);
  await abrirSobre(page);
  await expect(page.locator('.rsvp__solo-enlace')).toBeVisible();
  await expect(page.locator('.rsvp__limite')).toContainText('23 de enero');
  await expect(page.locator('#confirmar form')).toHaveCount(0);
});

test('con enlace: lugares asignados, aviso y nombre completo de cada persona', async ({ page }) => {
  await page.goto(enlace(codigoPrueba(), 'Familia Prueba', 3));
  await abrirSobre(page);
  const rsvp = page.locator('#confirmar');
  await expect(rsvp.locator('.rsvp__pases')).toHaveText('Tenemos 3 lugares reservados para ustedes.');
  await expect(rsvp.locator('.rsvp__aviso-pases')).toContainText('no se admitirán personas adicionales');
  await expect(rsvp.locator('.rsvp__asistente input')).toHaveCount(3);
  await rsvp.getByRole('button', { name: 'Una persona menos' }).click();
  await expect(rsvp.locator('.rsvp__asistente input')).toHaveCount(2);
  await rsvp.getByLabel('Nombre completo · persona 1').fill('Ana Prueba López');
  // Sin el segundo nombre completo no se confirma.
  await rsvp.getByLabel('Nombre completo · persona 2').fill('Luis');
  await rsvp.getByRole('button', { name: 'Confirmar asistencia' }).click();
  await expect(rsvp.locator('#rsvp-error-nombres')).toBeVisible();
  await rsvp.getByLabel('Nombre completo · persona 2').fill('Luis Prueba López');
  await rsvp.getByRole('button', { name: 'Confirmar asistencia' }).click();
  await expect(rsvp.locator('.rsvp__gracias')).toContainText('van 2 personas');
  const guardado = await page.evaluate(() => JSON.stringify(localStorage));
  expect(guardado).toContain('Ana Prueba López');
  expect(guardado).toContain('Luis Prueba López');

  // Al volver: cuántos de sus lugares y quiénes, con "Editar respuesta".
  await page.reload();
  await abrirSobre(page);
  await expect(rsvp.locator('.rsvp__resumen-titulo')).toHaveText('Ya confirmaron 2 de sus 3 lugares.');
  await expect(rsvp.locator('.rsvp__resumen-nombres li')).toHaveText(['Ana Prueba López', 'Luis Prueba López']);
  await rsvp.getByRole('button', { name: 'Editar respuesta' }).click();
  await expect(rsvp.getByLabel('Nombre completo · persona 2')).toHaveValue('Luis Prueba López');
});

test('pasado el 23 de enero ya no se confirma ni se edita', async ({ page }) => {
  const codigo = codigoPrueba();
  await page.goto(enlace(codigo, 'Familia Prueba', 2));
  await abrirSobre(page);
  const rsvp = page.locator('#confirmar');
  await rsvp.getByLabel('Nombre completo · persona 1').fill('Ana Prueba López');
  await rsvp.getByLabel('Nombre completo · persona 2').fill('Luis Prueba López');
  await rsvp.getByRole('button', { name: 'Confirmar asistencia' }).click();
  await expect(rsvp.locator('.rsvp__gracias')).toBeVisible();

  // El 23 todavía se puede editar (el día límite cuenta completo, hora de la CDMX).
  await page.clock.setFixedTime(new Date('2027-01-24T05:30:00Z'));
  await page.reload();
  await abrirSobre(page);
  await expect(rsvp.getByRole('button', { name: 'Editar respuesta' })).toBeVisible();

  // El 24 ya no: ven su respuesta y a quién escribirle.
  await page.clock.setFixedTime(new Date('2027-01-24T06:30:00Z'));
  await page.reload();
  await abrirSobre(page);
  await expect(rsvp.locator('.rsvp__resumen-titulo')).toHaveText('Ya confirmaron sus 2 lugares.');
  await expect(rsvp.locator('.rsvp__resumen-nombres li')).toHaveCount(2);
  await expect(rsvp.getByRole('button', { name: 'Editar respuesta' })).toHaveCount(0);
  await expect(rsvp.locator('.rsvp__cerrado')).toContainText('terminó el 23 de enero');

  // Una familia que nunca respondió tampoco puede confirmar.
  await page.goto(enlace(codigoPrueba(), 'Familia Tarde', 2));
  await abrirSobre(page);
  await expect(rsvp.locator('form')).toHaveCount(0);
  await expect(rsvp.locator('.rsvp__cerrado')).toContainText('El plazo para confirmar terminó el 23 de enero');
});
