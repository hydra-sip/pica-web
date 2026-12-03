import { DefinicionEmpate, ResultadoPayload } from '../api/partidoApi';

export type { DefinicionEmpate };

/** El marcador como lo tipea el capitán: texto, para que un campo vacío no sea un 0. */
export interface Marcador {
  local: string;
  visitante: string;
  penalesLocal: string;
  penalesVisitante: string;
}

export const MARCADOR_VACIO: Marcador = {
  local: '',
  visitante: '',
  penalesLocal: '',
  penalesVisitante: '',
};

export const esEmpate = (m: Marcador): boolean => m.local !== '' && m.local === m.visitante;

/**
 * Qué pasa si un partido termina empatado, según la disciplina del torneo (PICA-495): por penales (fútbol), por
 * desempate (el resto, como ajedrez) o no se puede empatar (tenis, pádel, vóley, básquet). Lo dice el back en
 * `definicionEmpate` del partido; un back sin el campo se toma como penales, la regla de antes.
 */
export interface ReglaEmpate {
  definicion: DefinicionEmpate;
  /** En la fase de grupos (CR-02) se puede empatar y no hay definición, salvo que la disciplina no tenga empate. */
  enGrupos: boolean;
}

export const LLAVE_CON_PENALES: ReglaEmpate = { definicion: 'PENALES', enGrupos: false };

export const reglaDelPartido = (partido: {
  fase: string;
  definicionEmpate?: DefinicionEmpate | null;
}): ReglaEmpate => ({
  definicion: partido.definicionEmpate ?? 'PENALES',
  enGrupos: partido.fase === 'GRUPOS',
});

/** «penales» o «desempate», para los campos y los mensajes. */
export const nombreDefinicion = (regla: ReglaEmpate): string =>
  regla.definicion === 'PENALES' ? 'penales' : 'desempate';

/** Si con este marcador hay que cargar los penales o el desempate. */
export const pideDefinicion = (m: Marcador, regla: ReglaEmpate): boolean =>
  esEmpate(m) && !regla.enGrupos && regla.definicion !== 'SIN_EMPATE';

/** Lo mismo que valida el back al cargar, objetar o laudar. */
export const erroresDelMarcador = (
  m: Marcador,
  regla: ReglaEmpate = LLAVE_CON_PENALES
): Record<string, string> => {
  const errores: Record<string, string> = {};
  if (m.local === '') errores.puntajeLocal = 'Es obligatorio.';
  if (m.visitante === '') errores.puntajeVisitante = 'Es obligatorio.';
  if (regla.definicion === 'SIN_EMPATE' && esEmpate(m))
    errores.puntajeVisitante = 'No puede terminar empatado: tiene que haber un ganador.';
  if (pideDefinicion(m, regla)) {
    const nombre = nombreDefinicion(regla);
    if (m.penalesLocal === '') errores.penalesLocal = `Con empate, se define por ${nombre}.`;
    if (m.penalesVisitante === '')
      errores.penalesVisitante = `Con empate, se define por ${nombre}.`;
    if (m.penalesLocal !== '' && m.penalesLocal === m.penalesVisitante)
      errores.penalesVisitante =
        regla.definicion === 'PENALES'
          ? 'Los penales tienen que definir un ganador.'
          : 'El desempate tiene que definir un ganador.';
  }
  return errores;
};

const numero = (valor: string): number | null => (valor.trim() === '' ? null : Number(valor));

export const payloadDelMarcador = (
  m: Marcador,
  regla: ReglaEmpate = LLAVE_CON_PENALES
): ResultadoPayload => {
  const conDefinicion = pideDefinicion(m, regla);
  return {
    puntajeLocal: Number(m.local),
    puntajeVisitante: Number(m.visitante),
    penalesLocal: conDefinicion ? numero(m.penalesLocal) : null,
    penalesVisitante: conDefinicion ? numero(m.penalesVisitante) : null,
  };
};
