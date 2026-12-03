import { describe, expect, it } from 'vitest';
import { EstadoRifa, PremioRifa, TicketDetalle } from '../api/rifaApi';
import { avisoDeNumerosTomados, resultadoDelTicket } from './formato';

describe('avisoDeNumerosTomados', () => {
  it('con un número lleva el artículo y pide elegir otro', () => {
    expect(avisoDeNumerosTomados([7])).toBe('Alguien eligió antes el 7: elegí otro.');
  });

  it('con varios los enumera con «y»', () => {
    expect(avisoDeNumerosTomados([7, 12])).toBe(
      'Alguien eligió antes los números 7 y 12: elegí otros.'
    );
    expect(avisoDeNumerosTomados([3, 7, 12])).toBe(
      'Alguien eligió antes los números 3, 7 y 12: elegí otros.'
    );
  });

  it('si el back no dijo cuáles, avisa igual', () => {
    expect(avisoDeNumerosTomados([])).toBe(
      'Alguien eligió antes alguno de esos números: elegí otros.'
    );
  });
});

describe('resultadoDelTicket (HU-504)', () => {
  const premio = (puesto: number, numeroGanador: number): PremioRifa => ({
    puesto,
    pct: 50,
    descripcion: null,
    numeroGanador,
  });
  // Solo cuentan el estado de la rifa y los premios; el resto del ticket no se usa.
  const ticket = (
    rifaEstado: EstadoRifa,
    premiosGanados: PremioRifa[],
    premioAcreditado: number | null = null
  ) => ({ rifaEstado, premiosGanados, premioAcreditado }) as TicketDetalle;

  it('antes del sorteo no dice nada', () => {
    const resultado = resultadoDelTicket(ticket('CERRADA', []));

    expect(resultado).toBeNull();
  });

  it('sorteada y sin premios, no ganó', () => {
    const resultado = resultadoDelTicket(ticket('SORTEADA', []));

    expect(resultado).toEqual({ texto: 'Esta vez no ganaste.', gano: false });
  });

  it('con un premio dice el puesto y el número', () => {
    const resultado = resultadoDelTicket(ticket('SORTEADA', [premio(1, 12)]));

    expect(resultado).toEqual({ texto: '¡Ganaste el 1º premio con el #12!', gano: true });
  });

  it('con dos premios los une con «y»', () => {
    const resultado = resultadoDelTicket(ticket('EN_REVISION', [premio(1, 12), premio(3, 40)]));

    expect(resultado).toEqual({
      texto: '¡Ganaste el 1º premio con el #12 y el 3º premio con el #40!',
      gano: true,
    });
  });

  it('liquidada, suma lo que se le acreditó (HU-606)', () => {
    const resultado = resultadoDelTicket(ticket('LIQUIDADA', [premio(1, 12)], 15000));

    // Intl separa el $ con un espacio duro (U+00A0)
    expect(resultado?.texto).toBe(
      '¡Ganaste el 1º premio con el #12! Te acreditamos $ 15.000,00 en tu billetera.'
    );
  });

  it('sin liquidar no habla de lo acreditado aunque venga', () => {
    const resultado = resultadoDelTicket(ticket('SORTEADA', [premio(1, 12)], 15000));

    expect(resultado?.texto).toBe('¡Ganaste el 1º premio con el #12!');
  });
});
