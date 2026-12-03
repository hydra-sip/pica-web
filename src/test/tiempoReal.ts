import { waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { websocketService } from '../realtime/websocketService';

// La pantalla se suscribe al tiempo real en un useEffect, que React corre un momento después de pintar. Un mensaje o
// una reconexión simulados antes de eso no le llegan a nadie, y el test falla de a ratos (más en el CI, que es más
// lento). Antes de simular, hay que esperar las suscripciones: `cuantas` es cuántos componentes de la pantalla
// escuchan (la ficha del torneo, por ejemplo, tiene tres: la página, el bracket y el próximo cruce).

export const esperarSuscripcionAlTorneo = (torneoId: number, cuantas = 1) =>
  waitFor(() => expect(websocketService.suscripcionesAlTorneo(torneoId)).toBe(cuantas));

export const esperarSuscripcionALaRifa = (rifaId: number, cuantas = 1) =>
  waitFor(() => expect(websocketService.suscripcionesALaRifa(rifaId)).toBe(cuantas));

export const esperarSuscripcionANotificaciones = (cuantas = 1) =>
  waitFor(() => expect(websocketService.suscripcionesANotificaciones()).toBe(cuantas));
