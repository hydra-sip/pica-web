import { httpClient } from './httpClient';
import { EstadoTorneo } from './torneoApi';
import { UsuarioPublico } from './jugadorApi';
import { PageResponse } from './usuarioApi';

export type EstadoInscripcion =
  'BORRADOR' | 'PENDIENTE_PAGO' | 'CONFIRMADA' | 'CANCELADA' | 'REINTEGRADA';

/**
 * Con qué rol participa en la inscripción el usuario que la consulta (HU-209). `ORGANIZADOR` solo llega en el
 * detalle: el organizador no se inscribe en su propio torneo.
 */
export type RolEnInscripcion = 'CAPITAN' | 'JUGADOR' | 'INDIVIDUAL' | 'ORGANIZADOR';

/** El equipo dentro de una inscripción o de un resumen de pago. */
export interface EquipoInscripto {
  id: number;
  nombre: string;
  /** Para marcar al capitán en la nómina, mire quien mire (HU-209). */
  capitanId: number;
}

/** El torneo de una inscripción, para mostrarlo y llegar a su ficha con `torneoApi.getTorneoBySlug`. */
export interface TorneoDeInscripcion {
  id: number;
  nombre: string;
  /** Null mientras el torneo no se publicó, cosa que no pasa con uno que ya tiene inscripciones. */
  slug: string | null;
  estado: EstadoTorneo;
}

/**
 * Fila de GET /inscripciones/mias: las que armé y las confirmadas de equipos ajenos donde figuro en la nómina.
 * La individual lleva `usuarioId`; la de equipo, `equipo`.
 */
export interface InscripcionResumen {
  id: number;
  torneoId: number;
  torneo: TorneoDeInscripcion;
  usuarioId?: number | null;
  estado: EstadoInscripcion;
  creadoEn: string;
  modificadoEn: string;
  equipo?: EquipoInscripto | null;
  /** El del usuario de la sesión. */
  rol: RolEnInscripcion;
  /** El capitán lo invitó a la nómina o le propuso un reemplazo y todavía no respondió. */
  invitacionPendiente?: boolean;
}

/**
 * Lo que el capitán le propuso al usuario de la sesión y todavía no respondió: entrar a la nómina del borrador
 * (`NOMINA`) o entrar en lugar de `sale` en la inscripción confirmada (`REEMPLAZO`).
 */
export interface InvitacionInscripcion {
  tipo: 'NOMINA' | 'REEMPLAZO';
  sale?: UsuarioPublico | null;
}

/**
 * GET /inscripciones/{id}; también lo devuelven el alta, editar, confirmar, reabrir y pagar.
 * La de equipo lleva `equipo` y `nomina` (con el capitán) y su `usuarioId` es null.
 */
export interface InscripcionDetalle extends InscripcionResumen {
  /** Se completa al confirmar; en BORRADOR es null. */
  reglamentoAceptadoEn?: string | null;
  nomina?: UsuarioPublico[] | null;
  /**
   * El % del premio del equipo de cada integrante de la nómina, sumando 100 (CR-05). Null en la individual y en
   * la de equipo que se liquida con todo al capitán (las de torneos que cerraron la inscripción antes del cambio).
   */
  reparto?: RepartoIntegrante[] | null;
  /** Los ids de la nómina que todavía no aceptaron la invitación del capitán; vacía si están todos. */
  pendientes?: number[] | null;
  /** La invitación sin responder del usuario de la sesión, o null. */
  invitacion?: InvitacionInscripcion | null;
}

/** Lo que le toca del premio del equipo a un integrante de la nómina: de 0 a 100, con hasta dos decimales. */
export interface RepartoIntegrante {
  usuarioId: number;
  pct: number;
}

/** Cuerpo de crear y editar en un torneo por equipos: exactamente uno de equipoId y nombreEquipoNuevo. */
export interface InscripcionEquipoPayload {
  equipoId?: number;
  /** Hasta 100 caracteres; se crea el equipo con el capitán como capitán e integrante. */
  nombreEquipoNuevo?: string;
  /** Ids de los demás jugadores; el capitán entra siempre, figure o no. */
  nomina?: number[];
}

/** GET /inscripciones/{id}/resumen-pago. La individual lleva `participante`; la de equipo, `equipo`. */
export interface ResumenPago {
  inscripcionId: number;
  torneo: { id: number; nombre: string };
  participante?: UsuarioPublico | null;
  equipo?: EquipoInscripto | null;
  /** El valor de la inscripción, que va entero al torneo. */
  monto: number;
  /** Los de la plataforma, que se cobran aparte. */
  gastosAdministrativos: number;
  /** Monto más gastos administrativos: lo que se cobra. */
  total: number;
  moneda: string;
  cupoMaximo: number;
  /** El cupo máximo menos las inscripciones confirmadas. */
  cupoDisponible: number;
  cierreInscripcionEn: string;
}

/** Cuerpo del reemplazo: sale un jugador de la nómina y entra otro. */
export interface ReemplazoPayload {
  saleUsuarioId: number;
  entraUsuarioId: number;
}

/** Un reemplazo del historial (GET /inscripciones/{id}/reemplazos): quién salió, quién entró, cuándo y quién lo hizo. */
export interface Reemplazo {
  sale: UsuarioPublico;
  entra: UsuarioPublico;
  /** Cuándo aceptó el que entra; si está pendiente, cuándo se propuso. */
  reemplazadoEn: string;
  realizadoPor: UsuarioPublico;
  /** El que entra todavía no aceptó: la nómina no cambió. */
  pendiente?: boolean;
}

/** POST /inscripciones/{id}/rechazo-reprogramacion (CR-01-3): la inscripción quedó REINTEGRADA. */
export interface RechazoReprogramacion {
  inscripcionId: number;
  torneoId: number;
  estado: 'REINTEGRADA';
  /** Lo que volvió a la billetera de quien pagó, sin los gastos administrativos; 0 en un torneo sin costo. */
  reintegrado: number;
}

// Inscripciones del participante. Crear, editar, reemplazar, cancelar, confirmar, reabrir, ver el
// resumen de pago y pagar exigen INSCRIPCION_GESTIONAR; ver y listar alcanza con estar logueado.
export const inscripcionApi = {
  /** Borrador en un torneo. En uno individual va sin cuerpo; en uno por equipos, con el equipo y la nómina. */
  crear: async (
    torneoId: number,
    payload?: InscripcionEquipoPayload
  ): Promise<InscripcionDetalle> => {
    return httpClient.post<InscripcionDetalle>(`/torneos/${torneoId}/inscripciones`, payload);
  },

  obtener: async (id: number): Promise<InscripcionDetalle> => {
    return httpClient.get<InscripcionDetalle>(`/inscripciones/${id}`);
  },

  /** Cambia el equipo y la nómina de un borrador de equipo. */
  editar: async (id: number, payload: InscripcionEquipoPayload): Promise<InscripcionDetalle> => {
    return httpClient.put<InscripcionDetalle>(`/inscripciones/${id}`, payload);
  },

  /** Pasa a CANCELADA un borrador o una pendiente de pago. */
  cancelar: async (id: number): Promise<void> => {
    return httpClient.delete<void>(`/inscripciones/${id}`);
  },

  /** Confirma el borrador aceptando el reglamento: queda PENDIENTE_PAGO, o CONFIRMADA si el torneo es gratis. */
  confirmar: async (id: number, reglamentoAceptado: boolean): Promise<InscripcionDetalle> => {
    return httpClient.put<InscripcionDetalle>(`/inscripciones/${id}/confirmar`, {
      reglamentoAceptado,
    });
  },

  /** Vuelve una pendiente de pago a borrador (se pierde la aceptación del reglamento). */
  reabrir: async (id: number): Promise<InscripcionDetalle> => {
    return httpClient.put<InscripcionDetalle>(`/inscripciones/${id}/reabrir`);
  },

  resumenPago: async (id: number): Promise<ResumenPago> => {
    return httpClient.get<ResumenPago>(`/inscripciones/${id}/resumen-pago`);
  },

  /** Cobra y deja la inscripción en CONFIRMADA. Reintentar una ya confirmada responde 200 sin cobrar. */
  pagar: async (id: number): Promise<InscripcionDetalle> => {
    return httpClient.post<InscripcionDetalle>(`/inscripciones/${id}/pago`);
  },

  /** Las que armó el usuario (todos los estados, la más nueva primero); con `torneoId`, solo las de ese torneo. */
  /** Reemplazo en una CONFIRMADA de equipo, solo del capitán: devuelve la inscripción con la nómina actualizada. */
  reemplazar: async (id: number, payload: ReemplazoPayload): Promise<InscripcionDetalle> => {
    return httpClient.post<InscripcionDetalle>(`/inscripciones/${id}/reemplazos`, payload);
  },

  /**
   * El capitán cambia el reparto del premio (CR-05): todos los integrantes de la nómina, una vez cada uno, sumando
   * 100. Vale en BORRADOR, PENDIENTE_PAGO o CONFIRMADA mientras el torneo tenga la inscripción abierta.
   */
  repartir: async (id: number, reparto: RepartoIntegrante[]): Promise<InscripcionDetalle> => {
    return httpClient.put<InscripcionDetalle>(`/inscripciones/${id}/reparto`, reparto);
  },

  /**
   * La nueva fecha del torneo no le sirve (CR-01-3): solo el participante de la individual o el capitán, dentro del
   * plazo. Se le devuelve la inscripción, sin los gastos administrativos, y pierde el lugar.
   */
  rechazarReprogramacion: async (id: number): Promise<RechazoReprogramacion> => {
    return httpClient.post<RechazoReprogramacion>(`/inscripciones/${id}/rechazo-reprogramacion`);
  },

  /** El invitado acepta su lugar en la nómina del borrador o el reemplazo que le propuso el capitán. */
  aceptarInvitacion: async (id: number): Promise<InscripcionDetalle> => {
    return httpClient.put<InscripcionDetalle>(`/inscripciones/${id}/invitacion`);
  },

  /** El invitado rechaza: sale de la nómina del borrador, o el reemplazo se descarta. */
  rechazarInvitacion: async (id: number): Promise<void> => {
    await httpClient.delete<void>(`/inscripciones/${id}/invitacion`);
  },

  /** Historial de reemplazos, del más viejo al más nuevo. Lo ven el capitán, la nómina y el organizador. */
  reemplazos: async (id: number): Promise<Reemplazo[]> => {
    return httpClient.get<Reemplazo[]>(`/inscripciones/${id}/reemplazos`);
  },

  listarMias: async (params?: {
    torneoId?: number;
    page?: number;
    size?: number;
  }): Promise<PageResponse<InscripcionResumen>> => {
    return httpClient.get<PageResponse<InscripcionResumen>>('/inscripciones/mias', { params });
  },
};
