import React from 'react';
import { Field, Input } from '../../shared/ui';
import {
  LLAVE_CON_PENALES,
  Marcador,
  ReglaEmpate,
  nombreDefinicion,
  pideDefinicion,
} from '../marcador';

interface CamposMarcadorProps {
  marcador: Marcador;
  errores: Record<string, string>;
  nombreLocal?: string;
  nombreVisitante?: string;
  onChange: (marcador: Marcador) => void;
  /** Qué pasa con un empate según la disciplina y la fase (PICA-495). */
  regla?: ReglaEmpate;
}

/** Los dos puntajes enfrentados y, si empatan, los penales o el desempate. Lo usan la carga, la objeción y el laudo. */
export const CamposMarcador: React.FC<CamposMarcadorProps> = ({
  marcador,
  errores,
  nombreLocal,
  nombreVisitante,
  onChange,
  regla = LLAVE_CON_PENALES,
}) => {
  const nombre = nombreDefinicion(regla) === 'penales' ? 'Penales' : 'Desempate';
  const campo = (nombre: keyof Marcador, label: React.ReactNode, error: string | undefined) => (
    <Field label={label} error={error}>
      <Input
        type="number"
        min={0}
        inputMode="numeric"
        value={marcador[nombre]}
        onChange={(e) => onChange({ ...marcador, [nombre]: e.target.value })}
      />
    </Field>
  );

  return (
    <>
      <div className="partido-marcador">
        {campo('local', nombreLocal, errores.puntajeLocal)}
        <span className="partido-guion" aria-hidden="true">
          -
        </span>
        {campo('visitante', nombreVisitante, errores.puntajeVisitante)}
      </div>
      {pideDefinicion(marcador, regla) && (
        <div className="partido-marcador">
          {campo('penalesLocal', `${nombre} local`, errores.penalesLocal)}
          <span className="partido-guion" aria-hidden="true">
            -
          </span>
          {campo('penalesVisitante', `${nombre} visitante`, errores.penalesVisitante)}
        </div>
      )}
    </>
  );
};
