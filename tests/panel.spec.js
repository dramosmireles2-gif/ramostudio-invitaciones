// De la invitación al panel: lo que hace el invitado le llega a los novios.
// (Hoy en el mismo navegador; con Supabase, entre teléfonos.)
import { test, expect } from '@playwright/test';
import { enlaceFamilia, codigoPrueba, abrirSobre, entrarAlPanel } from './ayudas.js';

const CAPTURAS = 'test-results/capturas';

test('la confirmación y el mensaje del invitado aparecen en el panel', async ({ page }) => {
  const codigo = codigoPrueba();
  await page.goto(enlaceFamilia(codigo, 'Familia Prueba Panel', 5));
  await abrirSobre(page);
  const rsvp = page.locator('.rsvp');
  await rsvp.getByRole('button', { name: 'Una persona menos' }).click();
  await rsvp.getByRole('button', { name: 'Confirmar asistencia' }).click();
  await expect(rsvp.locator('.rsvp__gracias')).toContainText('van 4 personas');
  await page.locator('.mensajes').getByLabel('Su mensaje').fill('Los queremos mucho.');
  await page.locator('.mensajes').getByRole('button', { name: /Enviar mensaje/ }).click();
  await expect(page.locator('.mensajes__gracias')).toBeVisible();

  await entrarAlPanel(page);
  await expect(page.locator('body')).toContainText('Iris & Alex');
  await expect(page.locator('body')).toContainText('Familia Prueba Panel confirmó 4 de 5 pases.');
  await page.screenshot({ path: `${CAPTURAS}/escritorio-20-panel-resumen.png` });

  await page.goto('/panel/app.html#invitados');
  await expect(page.locator('body')).toContainText('Familia Prueba Panel');
  await expect(page.locator('body')).toContainText('4 de 5 personas');
  await page.screenshot({ path: `${CAPTURAS}/escritorio-21-panel-invitados.png` });

  await page.goto('/panel/app.html#mensajes');
  await expect(page.locator('body')).toContainText('Los queremos mucho.');
  await page.screenshot({ path: `${CAPTURAS}/escritorio-22-panel-mensajes.png` });
});

test('el enlace que arma el panel abre la invitación de esa familia', async ({ page }) => {
  await entrarAlPanel(page);
  const enlace = await page.evaluate(async () => {
    const data = await import('/src/data/index.js');
    const links = await import('/src/lib/links.js');
    const sesion = await data.getSesion();
    const ev = await data.getEventoPorId(sesion.eventoId);
    const f = await data.crearFamilia(ev.id, { nombre: 'Familia Prueba Desde Panel', pasesAsignados: 2 });
    return links.enlaceFamilia(ev.slug, f.codigo, f);
  });
  // El enlace usa el dominio de clientes (pendiente); aquí se abre en localhost.
  const url = new URL(enlace);
  expect(url.pathname).toBe('/iris-alex/');
  await page.goto(url.pathname + url.search);
  await expect(page.locator('.sobre__familia')).toHaveText('Familia Prueba Desde Panel');
  await abrirSobre(page);
  await expect(page.locator('.rsvp')).toContainText('Tenemos 2 lugares reservados para ustedes.');
});

test('el panel lleva la paleta de la invitación y solo ajusta las secciones que tiene', async ({ page }) => {
  await entrarAlPanel(page);
  // Fondo negro de Iris & Alex (#0C0B09), no el crema de la marca.
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(12, 11, 9)');

  await page.goto('/panel/app.html#mas');
  const opciones = page.locator('.mas__opcion-titulo');
  // Iris & Alex tiene mensajes y lluvia de sobres (sección regalos): las dos se ajustan aquí.
  await expect(opciones).toContainText(['Mensajes de sus invitados', 'Actividad reciente', 'Mesa de regalos', 'Datos de su invitación', 'Exportar lista a Excel']);

  // Frase, vestimenta y canción se editan y llegan a la invitación.
  await page.goto('/panel/app.html#datos-evento');
  await page.locator('#ev-vd').fill('Todos de negro');
  await page.locator('#ev-mu').fill('no es un link');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.locator('#ev-mu')).toHaveAttribute('aria-invalid', 'true');
  await page.locator('#ev-mu').fill('https://www.youtube.com/watch?v=rtOvBOTyX00');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await page.reload();
  await expect(page.locator('#ev-vd')).toHaveValue('Todos de negro');
  await page.screenshot({ path: `${CAPTURAS}/panel-datos-invitacion.png`, fullPage: true });

  await page.goto('/iris-alex/');
  await abrirSobre(page);
  await expect(page.locator('.vestimenta__detalle')).toHaveText('Todos de negro');
});

test('grupo propio al agregar una familia y el mismo grupo para varias a la vez', async ({ page }) => {
  await entrarAlPanel(page);
  await page.goto('/panel/app.html#invitados');
  for (const nombre of ['Familia Grupo Uno', 'Familia Grupo Dos']) {
    await page.getByRole('button', { name: /^Agregar (la primera )?familia$/ }).click();
    await page.locator('#ff-nombre').fill(nombre);
    await page.getByRole('button', { name: 'Agregar a la lista' }).click();
    await page.goto('/panel/app.html#invitados');
  }
  await page.getByRole('button', { name: 'Agregar familia' }).click();
  await page.locator('#ff-nombre').fill('Familia Grupo Tres');
  await expect(page.locator('[data-grupo-nuevo]')).toBeHidden();
  await page.locator('#ff-grupo').selectOption('__nuevo');
  await page.locator('#ff-grupo-nuevo').fill('Padrinos');
  await page.getByRole('button', { name: 'Agregar a la lista' }).click();

  await page.goto('/panel/app.html#invitados');
  await page.getByRole('button', { name: 'Asignar grupo a varias' }).click();
  await page.locator('#ag-grupo').selectOption('Padrinos');
  await page.locator('label.seleccion__persona', { hasText: 'Familia Grupo Uno' }).click();
  await page.locator('label.seleccion__persona', { hasText: 'Familia Grupo Dos' }).click();
  await page.getByRole('button', { name: 'Aplicar a 2 familias' }).click();
  const grupos = await page.evaluate(async () => {
    const d = await import('/src/data/index.js');
    const ev = await d.getEvento('iris-alex');
    return (await d.getFamilias(ev.id)).filter((f) => f.nombre.startsWith('Familia Grupo')).map((f) => f.grupo);
  });
  expect(grupos).toEqual(['Padrinos', 'Padrinos', 'Padrinos']);
});

test('en el plano, los lugares de una mesa grande no se empalman', async ({ page }) => {
  await entrarAlPanel(page);
  await page.evaluate(async () => {
    const d = await import('/src/data/index.js');
    const ev = await d.getEvento('iris-alex');
    await d.crearFamilia(ev.id, { nombre: 'Familia Mesas', pasesAsignados: 2 });
    for (const capacidad of [10, 20, 30]) await d.crearMesa(ev.id, { nombre: `Mesa de ${capacidad}`, capacidad });
  });
  await page.goto('/panel/app.html#mesas');
  await expect(page.locator('.mesa-mini')).toHaveCount(3);
  const choques = await page.evaluate(() => [...document.querySelectorAll('.mesa-mini')].reduce((n, mesa) => {
    const r = [...mesa.querySelectorAll('.mesa-mini__lugar')].map((e) => e.getBoundingClientRect());
    return n + r.filter((a, i) => { const b = r[(i + 1) % r.length]; return Math.hypot(a.x - b.x, a.y - b.y) < a.width; }).length;
  }, 0));
  expect(choques).toBe(0);
});

// Demo (Mariana & Diego): entra directo, sin login.
async function entrarAlDemo(page) {
  await page.goto('/panel/');
  await page.waitForURL('**/panel/app.html**');
  await page.goto('/panel/app.html#mesas');
}

test('plano del salón (demo): lugares sin encimarse y mesas sin chocar', async ({ page }) => {
  await entrarAlDemo(page);
  await page.evaluate(async () => {
    const d = await import('/src/data/index.js');
    const ev = await d.getEvento('mariana-diego');
    for (const capacidad of [10, 20, 30]) await d.crearMesa(ev.id, { nombre: `Mesa de ${capacidad}`, capacidad });
  });
  await page.reload();
  await expect(page.locator('.plano-salon [data-obj^="mesa:"]')).toHaveCount(15);
  // Lugares de cada mesa, y además ninguna mesa encima de otra ni de la pista.
  const choques = await page.evaluate(() => {
    const cajas = [...document.querySelectorAll('.plano-salon [data-obj]')].map((g) => g.getBoundingClientRect());
    let n = 0;
    for (const mesa of document.querySelectorAll('.plano-salon [data-obj^="mesa:"]')) {
      const r = [...mesa.querySelectorAll('.ps-lugar')].map((e) => e.getBoundingClientRect());
      n += r.filter((a, i) => { const b = r[(i + 1) % r.length]; return Math.hypot(a.x - b.x, a.y - b.y) < a.width * 0.95; }).length;
    }
    cajas.forEach((a, i) => cajas.slice(i + 1).forEach((b) => {
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) n += 1;
    }));
    return n;
  });
  expect(choques).toBe(0);
});

test('plano del salón (demo): se edita, se acerca y se guarda', async ({ page }) => {
  await entrarAlDemo(page);
  await page.goto('/panel/app.html#mesas');
  const plano = page.locator('.plano-salon');
  await expect(plano.locator('[data-obj="el:pista"]')).toBeVisible();
  const vista = () => plano.locator('.plano-salon__svg').getAttribute('viewBox');
  const antes = await vista();
  await plano.getByRole('button', { name: 'Acercar' }).click();
  expect(await vista()).not.toBe(antes);
  await plano.getByRole('button', { name: 'Ver todo el salón' }).click();
  expect(await vista()).toBe(antes);

  // Editar: la mesa pasa a rectangular y se agrega una cabina de fotos.
  await plano.getByRole('button', { name: 'Editar plano' }).click();
  await expect(plano.locator('.ps-guia')).toContainText('Así se edita su plano');
  await plano.getByRole('button', { name: 'Entendido' }).click();
  await plano.locator('[data-obj^="mesa:"]').first().click();
  await plano.getByRole('button', { name: 'Rectangular' }).click();
  await plano.getByRole('button', { name: 'Cerrar' }).click();
  await plano.getByRole('button', { name: 'Agregar' }).click();
  await page.locator('.bottom-sheet').getByRole('button', { name: 'Cabina de fotos' }).click();
  await expect(plano.locator('.ps-tarjeta')).toContainText('Cabina de fotos');
  await plano.getByRole('button', { name: 'Más ancho' }).click();

  const guardado = await page.evaluate(async () => {
    const d = await import('/src/data/index.js');
    const ev = await d.getEvento('mariana-diego');
    return { forma: Object.values(ev.plano.mesas)[0].forma, cabina: ev.plano.elementos.find((e) => e.tipo === 'cabina') };
  });
  expect(guardado.forma).toBe('rectangular');
  expect(guardado.cabina.ancho).toBe(300);

  // Acomodar: tocar la mesa abre su hoja para sentar a los invitados.
  await page.reload();
  await expect(plano.getByRole('button', { name: 'Editar plano' })).toBeVisible();
  await plano.locator('[data-obj^="mesa:"]').nth(1).click();
  await expect(page.locator('.bottom-sheet h2')).toHaveText('Mesa 2');
  await page.screenshot({ path: `${CAPTURAS}/escritorio-23-panel-plano.png` });
});

test('plano del salón (demo, celular): se edita a pantalla completa y de lejos un lugar abre su mesa', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await entrarAlDemo(page);
  const plano = page.locator('.plano-salon');
  await plano.getByRole('button', { name: 'Editar plano' }).click();
  await expect(plano).toHaveClass(/plano-salon--completo/);
  await plano.getByRole('button', { name: 'Entendido' }).click();
  await plano.getByRole('button', { name: 'Listo' }).click();
  await expect(plano).not.toHaveClass(/plano-salon--completo/);
  // Con todo el salón a la vista, tocar un lugar abre la hoja de su mesa.
  await plano.locator('[data-obj^="mesa:"]').first().locator('.ps-lugar-g').first().click();
  await expect(page.locator('.bottom-sheet h2')).toHaveText(/^Mesa /);
});
