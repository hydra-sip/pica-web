import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CompraRifa, ReservaRifa } from '../../api/rifaApi';
import { fechaHora, pesos } from '../../shared/formato';
import { Button, Card, Modal } from '../../shared/ui';
import { MetodoDePago } from '../../billetera/components/MetodoDePago';
import { SaldoRestante } from '../../billetera/components/SaldoRestante';
import { alcanzaElSaldo, useSaldo } from '../../billetera/hooks/useSaldo';
import '../../inscripciones/inscripciones.css';

interface PagoRifaProps {
  /** Para el resumen de la compra. */
  rifaTitulo: string;
  /** null con el popup cerrado. */
  reserva: ReservaRifa | null;
  /** El comprobante, después de pagar. */
  compra: CompraRifa | null;
  pagando: boolean;
  error: string | null;
  onPagar: () => void;
  onCancelar: () => void;
  onCerrar: () => void;
}

/**
 * Lo que falta para `hasta`, en segundos y actualizado cada segundo. La hora se lee en cada render: el popup está
 * montado desde que se abre la rifa, y una hora guardada al montarlo sumaba a la cuenta el rato que se pasó
 * eligiendo números (11:27 en vez de 10:00).
 */
const useSegundosHasta = (hasta: string | null): number => {
  const [, setTic] = useState(0);
  useEffect(() => {
    if (!hasta) return undefined;
    const intervalo = window.setInterval(() => setTic((n) => n + 1), 1000);
    return () => window.clearInterval(intervalo);
  }, [hasta]);
  return hasta ? Math.max(0, Math.floor((new Date(hasta).getTime() - Date.now()) / 1000)) : 0;
};

const reloj = (segundos: number): string =>
  `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

/** La garantía de custodia, con el mismo formato que en la inscripción al torneo. */
const Custodia: React.FC = () => (
  <section className="custodia">
    <span className="custodia-icono" aria-hidden="true">
      <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" />
      </svg>
    </span>
    <div>
      <h2>Garantía de fondos en custodia</h2>
      <p>
        El dinero queda retenido de forma segura en la plataforma hasta el sorteo, o se reintegra si
        la rifa se cancela.
      </p>
    </div>
  </section>
);

/**
 * El pago de la compra (PICA-223) con el saldo de la billetera (HU-603): con los números ya reservados muestra lo que
 * se cobra, el saldo y cuánto queda de la reserva, con los estilos de "Confirmar y pagar" de la inscripción (HU-406).
 * Si el saldo no alcanza, se carga acá mismo y los números siguen reservados. Después muestra el comprobante y el
 * saldo que quedó.
 */
export const PagoRifa: React.FC<PagoRifaProps> = ({
  rifaTitulo,
  reserva,
  compra,
  pagando,
  error,
  onPagar,
  onCancelar,
  onCerrar,
}) => {
  const segundos = useSegundosHasta(compra ? null : (reserva?.venceEn ?? null));
  const vencida = !compra && reserva !== null && segundos === 0;
  const saldo = useSaldo(reserva !== null);
  const { recargar } = saldo;

  // un rechazo por saldo (otro pago lo gastó mientras tanto): se relee para mostrar cuánto falta
  useEffect(() => {
    if (error && reserva) void recargar();
  }, [error, reserva, recargar]);

  if (compra) {
    return (
      <Modal
        isOpen
        title="¡Compra confirmada!"
        onClose={onCerrar}
        footer={
          <>
            <Button variant="secondary" onClick={onCerrar}>
              Listo
            </Button>
            {/* HU-404: el ticket digital con la numeración y el comprobante */}
            <Link to={`/tickets/${compra.ticketId}`} className="btn btn-primary">
              Ver mi ticket
            </Link>
          </>
        }
      >
        <Card className="resumen-pago">
          <h2>Comprobante</h2>
          <p className="resumen-pago-detalle">
            {rifaTitulo} • <span className="pago-codigo">{compra.ticketCodigo}</span>
          </p>
          <dl className="resumen-pago-lineas">
            <div>
              <dt>Tus números</dt>
              <dd>{compra.numeros.join(', ')}</dd>
            </div>
            <div>
              <dt>Números</dt>
              <dd>{pesos(compra.monto)}</dd>
            </div>
            <div>
              <dt>Gastos administrativos</dt>
              <dd>{pesos(compra.gastosAdministrativos)}</dd>
            </div>
            <div className="resumen-pago-total">
              <dt>Pagaste</dt>
              <dd>{pesos(compra.total)}</dd>
            </div>
          </dl>
          <p className="resumen-pago-extra">Fecha: {fechaHora(compra.compradoEn)}</p>
          <SaldoRestante />
        </Card>
      </Modal>
    );
  }

  if (!reserva) {
    return null;
  }

  return (
    <Modal isOpen title="Confirmar y pagar" onClose={onCancelar} closeDisabled={pagando}>
      <div className="pago-rifa">
        <Card className="resumen-pago">
          <h2>Resumen de compra</h2>
          <p className="resumen-pago-detalle">
            {rifaTitulo} • Números: {reserva.numeros.join(', ')}
          </p>
          <dl className="resumen-pago-lineas">
            <div>
              <dt>
                {reserva.numeros.length} × {pesos(reserva.precioNumero)}
              </dt>
              <dd>{pesos(reserva.monto)}</dd>
            </div>
            {reserva.gastosAdministrativos > 0 && (
              <div>
                <dt>Gastos administrativos</dt>
                <dd>{pesos(reserva.gastosAdministrativos)}</dd>
              </div>
            )}
            <div className="resumen-pago-total">
              <dt>Total a pagar</dt>
              <dd>{pesos(reserva.total)}</dd>
            </div>
          </dl>
          <p className={`resumen-pago-extra pago-reloj${vencida ? ' vencida' : ''}`} role="status">
            {vencida
              ? 'Se terminó el tiempo de la reserva: los números volvieron a estar disponibles.'
              : `Tus números quedan reservados ${reloj(segundos)} mientras pagás.`}
          </p>
        </Card>

        <MetodoDePago
          billetera={saldo.billetera}
          cargando={saldo.cargando}
          error={saldo.error}
          total={reserva.total}
          onCargado={() => void recargar()}
          deshabilitado={pagando || vencida}
        />

        <Custodia />

        {error && (
          <div className="alerta alerta-peligro" role="alert">
            {error}
          </div>
        )}

        <div className="inscripcion-acciones">
          <Button
            block
            onClick={onPagar}
            loading={pagando}
            disabled={vencida || !alcanzaElSaldo(saldo.billetera, reserva.total)}
          >
            {pagando ? 'Confirmando el pago...' : `Pagar ${pesos(reserva.total)} con saldo`}
          </Button>
          <Button variant="secondary" block onClick={onCancelar} disabled={pagando}>
            Cancelar
          </Button>
        </div>
      </div>
    </Modal>
  );
};
