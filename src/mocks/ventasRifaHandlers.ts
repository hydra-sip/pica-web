import { http, HttpResponse } from 'msw';
import type { VentaRifa } from '../api/ventasRifaApi';

// Las ventas de rifas del backoffice con datos fijos: se leen y se filtran como en el back (cada palabra en alguna
// columna, sin importar tildes ni mayúsculas).

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

const venta = (
  rifaId: number,
  rifaTitulo: string,
  numero: number,
  compradoEn: string,
  comprador: [string, string, string | null],
  estado: VentaRifa['estado'] = 'VENDIDO'
): VentaRifa => ({
  rifaId,
  rifaTitulo,
  organizadorNombre: 'Laura Fernández',
  organizadorUsername: 'lfernandez',
  numero,
  ticketCodigo: `R${rifaId}-${String(numero).padStart(4, '0')}`,
  compradorNombre: comprador[0],
  compradorUsername: comprador[1],
  compradorDocumento: comprador[2],
  compradoEn,
  precio: 500,
  moneda: 'ARS',
  estado,
});

const JUAN: [string, string, string | null] = ['Juan Pérez', 'jperez', 'DNI 30123456'];
const ANA: [string, string, string | null] = ['Ana Gómez', 'agomez', null];

export const VENTAS_RIFA: VentaRifa[] = [
  venta(1, 'Rifa del club', 7, '2026-11-20T15:00:00Z', JUAN),
  venta(1, 'Rifa del club', 3, '2026-11-20T15:00:00Z', JUAN),
  venta(1, 'Rifa del club', 15, '2026-11-18T12:30:00Z', ANA),
  venta(2, 'Rifa de la copa', 1, '2026-11-10T18:00:00Z', ANA, 'REINTEGRADO'),
];

const normalizar = (texto: string) =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const contiene = (texto: string | null, columnas: (string | null)[]) =>
  !texto ||
  normalizar(texto)
    .split(/\s+/)
    .filter(Boolean)
    .every((palabra) => columnas.some((c) => c !== null && normalizar(c).includes(palabra)));

const filtrar = (url: URL) => {
  const p = url.searchParams;
  const desde = p.get('desde');
  const hasta = p.get('hasta');
  return VENTAS_RIFA.filter(
    (v) =>
      contiene(p.get('rifa'), [v.rifaTitulo]) &&
      contiene(p.get('organizador'), [v.organizadorNombre, v.organizadorUsername]) &&
      contiene(p.get('comprador'), [
        v.compradorNombre,
        v.compradorUsername,
        v.compradorDocumento,
      ]) &&
      (!p.get('estado') || v.estado === p.get('estado')) &&
      (!desde || v.compradoEn.slice(0, 10) >= desde) &&
      (!hasta || v.compradoEn.slice(0, 10) <= hasta)
  );
};

export const ventasRifaHandlers = [
  http.get(`${API_URL}/admin/rifas/ventas`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? 0);
    const size = Number(url.searchParams.get('size') ?? 20);
    const ventas = filtrar(url);
    return HttpResponse.json({
      content: ventas.slice(page * size, (page + 1) * size),
      page: {
        size,
        number: page,
        totalElements: ventas.length,
        totalPages: Math.ceil(ventas.length / size),
      },
    });
  }),

  http.get(`${API_URL}/admin/rifas/ventas/archivo`, ({ request }) => {
    const url = new URL(request.url);
    const pdf = url.searchParams.get('formato') === 'pdf';
    return new HttpResponse(`Ventas de rifas;${filtrar(url).length}`, {
      headers: { 'Content-Type': pdf ? 'application/pdf' : 'text/csv' },
    });
  }),

  http.get(`${API_URL}/rifas/:id/ventas`, ({ request }) => {
    const pdf = new URL(request.url).searchParams.get('formato') === 'pdf';
    return new HttpResponse('Ventas de la rifa', {
      headers: { 'Content-Type': pdf ? 'application/pdf' : 'text/csv' },
    });
  }),
];
