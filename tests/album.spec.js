// Álbum con retos por mesa (demo de Mariana & Diego): el invitado entra por el
// QR de su mesa, sube la foto de un reto y suma los puntos una sola vez.
import { test, expect } from '@playwright/test';

const CAPTURAS = 'test-results/capturas';
// Foto de prueba (JPEG de 1x1) para no depender de la cámara.
const FOTO = {
  name: 'foto.jpg', mimeType: 'image/jpeg',
  buffer: Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=', 'base64'),
};

test('el invitado cumple un reto y su mesa suma los puntos una vez', async ({ page }, info) => {
  await page.goto('/album/?e=mariana-diego&m=mesa_07');
  await expect(page.locator('.album__mesa')).toHaveText('Mesa 7');
  // Mesa 7 trae dos retos cumplidos en los datos del demo.
  await expect(page.locator('.album__puntos-num')).toHaveText('160');
  await expect(page.getByText('2 de 6 retos cumplidos')).toBeVisible();
  await page.screenshot({ path: `${CAPTURAS}/${info.project.name}-40-album-retos.png` });

  await page.locator('input[data-reto="mesa"]').setInputFiles(FOTO);
  await expect(page.getByRole('heading', { name: 'Toda la mesa en una foto' })).toBeVisible();
  await page.getByLabel('Tu nombre (opcional)').fill('Sofía');
  await page.getByRole('button', { name: 'Subir al álbum' }).click();
  await expect(page.locator('.album__aviso')).toHaveText('¡+60 puntos para la Mesa 7! Ya van 220 puntos.');
  await expect(page.locator('.album__puntos-num')).toHaveText('220');
  await expect(page.locator('.album__foto').first()).toContainText('Sofía');

  // Otra foto del mismo reto entra al álbum, pero ya no suma.
  await page.locator('input[data-reto="mesa"]').setInputFiles(FOTO);
  await page.getByRole('button', { name: 'Subir al álbum' }).click();
  await expect(page.locator('.album__aviso')).toContainText('Ese reto ya lo había cumplido tu mesa');
  await expect(page.locator('.album__puntos-num')).toHaveText('220');
});

test('dos mesas empatadas en puntos no rompen el álbum', async ({ page }) => {
  // Mesa 7 trae 160 puntos en el demo; Mesa 1 la empata con dos retos de 80.
  await page.goto('/album/?e=mariana-diego&m=mesa_01');
  for (const [reto, puntos] of [['novios', '80'], ['baile', '160']]) {
    await page.locator(`input[data-reto="${reto}"]`).setInputFiles(FOTO);
    await page.getByRole('button', { name: 'Subir al álbum' }).click();
    await expect(page.locator('.album__puntos-num')).toHaveText(puntos);
  }
  await expect(page.locator('.album__aviso')).toHaveText('¡+80 puntos para la Mesa 1! Ya van 160 puntos.');
});

test('sin QR, el invitado elige su mesa y se recuerda', async ({ page }) => {
  await page.goto('/album/?e=mariana-diego');
  await page.getByRole('button', { name: 'Mesa 4', exact: true }).click();
  await expect(page.locator('.album__mesa')).toHaveText('Mesa 4');
  await page.reload();
  await expect(page.locator('.album__mesa')).toHaveText('Mesa 4');
});

test('la invitación del demo lleva al álbum', async ({ page }) => {
  await page.goto('/mariana-diego/?muestra=1');
  await expect(page.locator('.album-inv')).toContainText('Retos de fotos por mesa');
  await expect(page.locator('.album-inv a')).toHaveAttribute('href', '/album/?e=mariana-diego');
});
