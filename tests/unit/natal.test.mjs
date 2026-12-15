import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { natalAtivo } from '../../inclusiapp/src/natal.js';

const hora = (s) => Date.parse(s);
const app = (p) => new URL(`../../inclusiapp/${p}`, import.meta.url);

test('o Natal liga de 05/12 a 31/12/2026 (horário de Brasília) e desliga fora disso', () => {
  assert.equal(natalAtivo(hora('2026-12-04T23:59:59-03:00')), false);
  assert.equal(natalAtivo(hora('2026-12-05T00:00:00-03:00')), true);
  assert.equal(natalAtivo(hora('2026-12-25T12:00:00-03:00')), true);
  assert.equal(natalAtivo(hora('2026-12-31T23:59:59-03:00')), true);
  assert.equal(natalAtivo(hora('2027-01-01T00:00:00-03:00')), false);
});

test('?campanha=previa mostra o Natal fora do período; outro valor não muda nada', () => {
  assert.equal(natalAtivo(hora('2027-03-01T12:00:00-03:00'), '?campanha=previa'), true);
  assert.equal(natalAtivo(hora('2027-03-01T12:00:00-03:00'), '?campanha=outra'), false);
  assert.equal(natalAtivo(hora('2027-03-01T12:00:00-03:00'), ''), false);
});

test('as imagens e o CSS de Natal que o app usa existem', () => {
  const css = readFileSync(app('src/styles/natal.css'), 'utf8');
  const usadas = [...css.matchAll(/assets\/img\/natal\/([\w-]+\.(?:svg|webp))/g)].map((m) => m[1]);
  assert.ok(usadas.length > 0);
  for (const f of usadas) assert.ok(existsSync(app(`assets/img/natal/${f}`)), f);
  assert.match(readFileSync(app('index.html'), 'utf8'), /src\/styles\/natal\.css/);
});

test('todo animal do app tem enfeite 3D no AR, e só os animais do app', async () => {
  const { ENFEITES } = await import('../../inclusiapp/src/ar/natalAnimais.js');
  const { ANIMALS } = await import('../../inclusiapp/src/config.js');
  const ids = ANIMALS.map((a) => a.id);
  for (const id of ids) assert.ok(ENFEITES[id]?.length, `${id} sem enfeite`);
  for (const id of Object.keys(ENFEITES)) assert.ok(ids.includes(id), `${id} não é um animal do app`);
  for (const lista of Object.values(ENFEITES)) {
    for (const e of lista) {
      assert.equal(typeof e.forma, 'function');
      assert.equal(e.pos.length, 3);
    }
  }
});
