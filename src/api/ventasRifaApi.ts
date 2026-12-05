import { FormatoArchivo } from '../shared/descargarArchivo';
import { httpClient } from './httpClient';
import { PageResponse } from './usuarioApi';

export type EstadoVenta = 'VENDIDO' | 'REINTEGRADO';

/** Un número vendido (o reintegrado) con quién lo compró. */
export interface VentaRifa {
  rifaId: number;
  rifaTitulo: string;
  organizadorNombre: string;
  organizadorUsername: string;
  numero: number;
  ticketCodigo: string;
  compradorNombre: string;
  compradorUsername: string;
  /** "DNI 30123456"; null si el comprador no lo cargó. */
  compradorDocumento: string | null;
  compradoEn: string;
  precio: number;
  moneda: string;
  estado: EstadoVenta;
}

/** Los filtros del backoffice; uno vacío no filtra. Las fechas van como yyyy-mm-dd y entran enteras. */
export interface FiltrosVentasRifa {
  rifa?: string;
  organizador?: string;
  /** Nombre, apellido, @usuario o número de documento. */
  comprador?: string;
  estado?: EstadoVenta;
  desde?: string;
  hasta?: string;
}

export const ventasRifaApi = {
  /** Las ventas de todas las rifas, de la más nueva a la más vieja (RIFA_ADMINISTRAR). */
  listar: async (
    filtros: FiltrosVentasRifa,
    page: number,
    size: number
  ): Promise<PageResponse<VentaRifa>> =>
    httpClient.get<PageResponse<VentaRifa>>('/admin/rifas/ventas', {
      params: { ...filtros, page, size },
    }),

  /** Las mismas ventas filtradas, sin paginar, para descargar. */
  archivo: async (filtros: FiltrosVentasRifa, formato: FormatoArchivo): Promise<Blob> =>
    httpClient.get<Blob>('/admin/rifas/ventas/archivo', {
      params: { ...filtros, formato },
      comoBlob: true,
    }),

  /** Las ventas de una rifa del organizador de la sesión, por número; de otro, 404. */
  deLaRifa: async (rifaId: number, formato: FormatoArchivo): Promise<Blob> =>
    httpClient.get<Blob>(`/rifas/${rifaId}/ventas`, {
      params: { formato },
      comoBlob: true,
    }),
};
