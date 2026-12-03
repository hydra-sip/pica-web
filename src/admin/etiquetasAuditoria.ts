import { AccionAuditoria, EntidadAuditoria, RegistroAuditoria } from '../api/auditoriaApi';

/** Cómo se leen las filas del libro de auditoría (HU-704), en su página y en el panel del backoffice. */

export const ACCIONES: Record<AccionAuditoria, string> = {
  LOGIN: 'Inicio de sesión',
  LOGIN_FALLIDO: 'Inicio de sesión fallido',
  LOGOUT: 'Cierre de sesión',
  ALTA: 'Alta',
  MODIFICACION: 'Modificación',
  BAJA: 'Baja',
  BLOQUEO: 'Bloqueo',
  DESBLOQUEO: 'Desbloqueo',
  PAGO: 'Pago',
  LAUDO: 'Laudo',
  SORTEO: 'Sorteo',
  CIERRE_INSCRIPCION: 'Cierre de inscripción',
  CIERRE_VENTA: 'Cierre de venta',
  LIQUIDACION: 'Liquidación',
  CANCELACION: 'Cancelación',
  REINTEGRO: 'Reintegro',
  SANCION: 'Sanción',
  CALIFICACION: 'Calificación',
};

export const ENTIDADES: Record<EntidadAuditoria, string> = {
  TORNEO: 'Torneo',
  PARTIDO: 'Partido',
  RIFA: 'Rifa',
  CUSTODIA: 'Custodia',
  BILLETERA: 'Billetera',
  CARGA_CRIPTO: 'Carga con cripto',
  USUARIO: 'Usuario',
  PARAMETRO: 'Parámetro',
  ALERTA_FRAUDE: 'Alerta de fraude',
};

export const entidad = (r: RegistroAuditoria): string =>
  r.entidad ? `${ENTIDADES[r.entidad] ?? r.entidad} ${r.entidadId ?? ''}`.trim() : '-';

/** Quién lo hizo. Un login con un usuario que no existe no tiene a quién: va lo que se escribió. */
export const quien = (r: RegistroAuditoria): string | null => {
  if (r.username) return `@${r.username}`;
  const identificador = r.detalle?.identificador;
  if (r.accion === 'LOGIN_FALLIDO' && typeof identificador === 'string')
    return `${identificador} (no existe)`;
  return null;
};
