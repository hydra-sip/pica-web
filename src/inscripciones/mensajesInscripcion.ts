import { ProblemDetail } from '../auth/types';

/**
 * Textos de las pantallas de inscripción que pisan los de `mensajeDeError`: los globales sirven a
 * otras pantallas (el login, el backoffice de roles) y acá el contexto es otro.
 */
export const MENSAJES_INSCRIPCION: Record<string, string> = {
  USUARIO_NO_ACTIVO:
    'El usuario no está activo (cuenta bloqueada o sin verificar), así que no se puede continuar.',
  // HU-703
  ORGANIZADOR_BLOQUEADO:
    'El organizador del torneo está bloqueado: por ahora no se puede inscribir nadie.',
};

/**
 * Los del paso 1, además de los de toda la inscripción. El 403 USUARIO_BLOQUEADO puede ser por la
 * cuenta del capitán o por un jugador de la nómina, así que no sirve el texto del login.
 */
export const MENSAJES_PASO_1: Record<string, string> = {
  ...MENSAJES_INSCRIPCION,
  USUARIO_BLOQUEADO:
    'Tu cuenta, o la de un jugador de la nómina, tiene un bloqueo vigente. Si creés que es un error, escribile a un administrador.',
  INSCRIPCION_NO_PERMITIDA_EN_TORNEO:
    'Sos el organizador o árbitro de este torneo: no podés inscribirte. Lo gestionás desde la consola.',
  NOMINA_PENDIENTE:
    'Falta que los jugadores invitados acepten. Les avisamos: cuando acepten todos, vas a poder continuar.',
};

/** Los de "Mi inscripción", además de los de toda la inscripción. */
export const MENSAJES_MI_INSCRIPCION: Record<string, string> = {
  ...MENSAJES_INSCRIPCION,
  INSCRIPCION_NO_ENCONTRADA: 'No encontramos esta inscripción.',
};

/** Los del reemplazo en "Mi inscripción": el bloqueo puede ser del que entra, como en el paso 1. */
export const MENSAJES_REEMPLAZO: Record<string, string> = {
  ...MENSAJES_PASO_1,
  REEMPLAZO_INVALIDO:
    'Ese cambio no se puede hacer: el que sale tiene que estar en la nómina y el que entra no.',
  JUGADOR_YA_INSCRIPTO: 'Ese jugador ya está en otra inscripción de este torneo.',
  INSCRIPCION_NO_ABIERTA: 'La inscripción del torneo ya cerró: la nómina quedó fija.',
  INSCRIPCION_NO_PERMITIDA_EN_TORNEO:
    'El organizador y los árbitros del torneo no pueden jugar en él.',
  INSCRIPCION_NO_EDITABLE: 'Esta inscripción ya no está confirmada.',
};

/** Los de aceptar o rechazar una invitación a la nómina o a un reemplazo. */
export const MENSAJES_INVITACION: Record<string, string> = {
  ...MENSAJES_REEMPLAZO,
  INVITACION_NO_ENCONTRADA: 'Esta invitación ya no está: la respondiste o el capitán la cambió.',
  INSCRIPCION_NO_EDITABLE: 'La inscripción cambió y la invitación ya no se puede responder.',
  USUARIO_BLOQUEADO: 'Tu cuenta tiene un bloqueo vigente: no podés sumarte a un equipo.',
  INSCRIPCION_NO_PERMITIDA_EN_TORNEO: 'Sos organizador o árbitro de este torneo: no podés jugarlo.',
  JUGADOR_YA_INSCRIPTO: 'Ya figurás en otra inscripción de este torneo.',
};

/**
 * El 409 NOMINA_PENDIENTE dice quiénes no aceptaron todavía: los nombra. Sin `pendientes` devuelve undefined y queda
 * el texto general.
 */
export const mensajeNominaPendiente = (err: unknown): string | undefined => {
  const problema = (err as { problemDetail?: ProblemDetail } | null)?.problemDetail;
  const pendientes = problema?.codigo === 'NOMINA_PENDIENTE' ? problema.pendientes : undefined;
  if (!pendientes || pendientes.length === 0) return undefined;
  const quienes = pendientes.map((j) => `${j.nombres} ${j.apellidos} (@${j.username})`).join(', ');
  return `Falta que acepten la invitación: ${quienes}. Les avisamos; cuando acepten, vas a poder continuar.`;
};

/** Los del reparto del premio (CR-05), en el paso 1 y en "Mi inscripción". */
export const MENSAJES_REPARTO: Record<string, string> = {
  ...MENSAJES_INSCRIPCION,
  VALIDACION:
    'No se pudo guardar el reparto: tienen que estar todos los integrantes, con un % de 0 a 100 (hasta dos decimales), y sumar 100 %.',
  INSCRIPCION_NO_ABIERTA: 'La inscripción del torneo ya cerró: el reparto quedó fijo.',
  INSCRIPCION_NO_EDITABLE: 'Esta inscripción ya no se puede modificar.',
};

/**
 * El 409 JUGADOR_YA_INSCRIPTO dice cuál es el jugador (CE4-4): lo nombra, o habla de vos si sos el capitán.
 * Sin `jugador` (un back viejo) devuelve undefined y queda el texto general de `mensajeDeError`.
 */
export const mensajeJugadorYaInscripto = (err: unknown, miId: number): string | undefined => {
  const problema = (err as { problemDetail?: ProblemDetail } | null)?.problemDetail;
  const jugador = problema?.codigo === 'JUGADOR_YA_INSCRIPTO' ? problema.jugador : undefined;
  if (!jugador) return undefined;
  if (jugador.id === miId) return 'Ya figurás en otra inscripción de este torneo.';
  return `${jugador.nombres} ${jugador.apellidos} (@${jugador.username}) ya figura en otra inscripción de este torneo. Elegí a otro jugador.`;
};
