import { EstadoRifa, TicketDetalle } from '../api/rifaApi';
import { EstadoTorneo } from '../api/torneoApi';
import { pesos } from '../shared/formato';
import { BadgeTone } from '../shared/ui';

// Montos y fechas para mostrar, y los <input type="datetime-local">: shared/formato.ts

export const ESTADO_RIFA_UI: Record<EstadoRifa, string> = {
  BORRADOR: 'Borrador',
  EN_VENTA: 'En venta',
  CERRADA: 'Cerrada',
  SORTEADA: 'Sorteada',
  EN_REVISION: 'En revisión',
  LIQUIDADA: 'Liquidada',
  CANCELADA: 'Cancelada',
};

/** Color del Badge de cada estado; los que no tienen uno propio van en neutro. */
export const TONO_ESTADO_RIFA: Record<EstadoRifa, BadgeTone> = {
  BORRADOR: 'aviso',
  EN_VENTA: 'exito',
  CERRADA: 'neutral',
  SORTEADA: 'info',
  EN_REVISION: 'aviso',
  LIQUIDADA: 'neutral',
  CANCELADA: 'peligro',
};

const SORTEADAS: EstadoRifa[] = ['SORTEADA', 'EN_REVISION', 'LIQUIDADA'];

/**
 * HU-504: qué le tocó al ticket en el sorteo, para el comprador; null si la rifa todavía no se sorteó.
 * Ej.: "¡Ganaste el 1º premio con el #12!" o "Esta vez no ganaste." Liquidada la rifa (HU-606), suma lo que se le
 * acreditó.
 */
export const resultadoDelTicket = (
  ticket: TicketDetalle
): { texto: string; gano: boolean } | null => {
  if (!SORTEADAS.includes(ticket.rifaEstado)) return null;
  if (ticket.premiosGanados.length === 0) return { texto: 'Esta vez no ganaste.', gano: false };
  const premios = ticket.premiosGanados
    .map((p) => `el ${p.puesto}º premio con el #${p.numeroGanador}`)
    .join(' y ');
  const acreditado =
    ticket.rifaEstado === 'LIQUIDADA' && ticket.premioAcreditado != null
      ? ` Te acreditamos ${pesos(ticket.premioAcreditado)} en tu billetera.`
      : '';
  return { texto: `¡Ganaste ${premios}!${acreditado}`, gano: true };
};

/** La rifa va con un torneo en borrador o publicado que todavía no empezó (lo mismo valida el back). */
export const ESTADOS_TORNEO_CON_RIFA: EstadoTorneo[] = [
  'BORRADOR',
  'INSCRIPCION_ABIERTA',
  'INSCRIPCION_CERRADA',
];

/**
 * El aviso cuando otro reservó antes alguno de los números elegidos (409 NUMERO_NO_DISPONIBLE): «Alguien eligió antes
 * el 7: elegí otro.» o «Alguien eligió antes los números 7 y 12: elegí otros.»
 */
export const avisoDeNumerosTomados = (numeros: number[]): string => {
  if (numeros.length === 0) return 'Alguien eligió antes alguno de esos números: elegí otros.';
  if (numeros.length === 1) return `Alguien eligió antes el ${numeros[0]}: elegí otro.`;
  const lista = `${numeros.slice(0, -1).join(', ')} y ${numeros[numeros.length - 1]}`;
  return `Alguien eligió antes los números ${lista}: elegí otros.`;
};
