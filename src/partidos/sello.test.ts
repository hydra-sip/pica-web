import { describe, expect, test } from 'vitest';
import { selloDelLaudo } from './sello';

// Los esperados salen de `printf 'laudo:…' | sha256sum`.

describe('el sello del laudo, como LaudoService.sello', () => {
  test('sin penales, los dos lugares van vacíos', async () => {
    const resultado = {
      puntajeLocal: 2,
      puntajeVisitante: 1,
      penalesLocal: null,
      penalesVisitante: null,
    };

    const sello = await selloDelLaudo(15, resultado, 'ab12cd', 'Se ve en el video');

    // laudo:15:2:1:::ab12cd:Se ve en el video
    expect(sello).toBe('597453c530fa8e951461dfd5126f6fd4bfbb181e8d8791e9f3bd9f41e26de4e5');
  });

  test('con penales, van después del puntaje', async () => {
    const resultado = {
      puntajeLocal: 1,
      puntajeVisitante: 1,
      penalesLocal: 4,
      penalesVisitante: 3,
    };

    const sello = await selloDelLaudo(15, resultado, 'ab12cd', 'Definido por penales');

    // laudo:15:1:1:4:3:ab12cd:Definido por penales
    expect(sello).toBe('ab5fa34d508066228ea6349ad02f31495ea9b8f02665281150c5812926a3d49a');
  });

  test('la justificación se recorta antes de sellar', async () => {
    const resultado = {
      puntajeLocal: 2,
      puntajeVisitante: 1,
      penalesLocal: null,
      penalesVisitante: null,
    };

    const sello = await selloDelLaudo(15, resultado, 'ab12cd', '  Se ve en el video \n');

    expect(sello).toBe('597453c530fa8e951461dfd5126f6fd4bfbb181e8d8791e9f3bd9f41e26de4e5');
  });
});
