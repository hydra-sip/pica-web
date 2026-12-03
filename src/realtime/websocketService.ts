import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import { getAccessToken } from '../api/httpClient';
import { Notificacion } from '../api/notificacionApi';
import { BracketTorneo, EstadoTorneo, RondaBracket } from '../api/torneoApi';
import { EstadoRifa, RifaDetalle } from '../api/rifaApi';

/** La cola de cada usuario (HU-808): pide sesión, así que la conexión manda el token en el CONNECT. */
const COLA_NOTIFICACIONES = '/user/queue/notificaciones';

export interface TorneoWebSocketMessage {
  tipo?: string;
  torneoId?: number;
  bracket?: BracketTorneo;
  rondas?: RondaBracket[];
  pozoEstimado?: number;
  premioRifaEstimado?: number | null;
  estado?: EstadoTorneo;
  [key: string]: unknown;
}

export interface RifaWebSocketMessage {
  tipo?: string;
  rifaId?: number;
  torneoId?: number | null;
  estado?: EstadoRifa;
  pozoEstimado?: number;
  numerosVendidos?: number;
  rifa?: RifaDetalle;
  [key: string]: unknown;
}

export interface TorneoSubscriptionCallbacks {
  onMessage: (data: TorneoWebSocketMessage) => void;
  onReconnect?: () => void;
}

export interface RifaSubscriptionCallbacks {
  onMessage: (data: RifaWebSocketMessage) => void;
  onReconnect?: () => void;
}

export const getWsUrl = (): string => {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL;
  }
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';
  try {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'http://localhost:8080';
    const parsed = new URL(apiUrl, origin);
    parsed.protocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    parsed.pathname = '/ws';
    parsed.search = '';
    return parsed.toString();
  } catch {
    return 'ws://localhost:8080/ws';
  }
};

class WebSocketService {
  private client: Client | null = null;
  private torneoListeners = new Map<number, Set<TorneoSubscriptionCallbacks>>();
  private rifaListeners = new Map<number, Set<RifaSubscriptionCallbacks>>();
  private notificacionListeners = new Set<(notificacion: Notificacion) => void>();
  private stompSubscriptions = new Map<string, StompSubscription>();
  private estadoListeners = new Set<(conectado: boolean) => void>();
  private isTestMode =
    typeof process !== 'undefined' &&
    (process.env.NODE_ENV === 'test' || import.meta.env.MODE === 'test');
  private wasConnected = false;
  // en los tests no hay broker: arranca conectado y la desconexión se simula con mockDisconnect
  private isConnected = this.isTestMode;

  constructor() {
    if (!this.isTestMode && typeof window !== 'undefined') {
      this.initClient();
    }
  }

  private initClient() {
    if (this.client) return;

    this.client = new Client({
      brokerURL: getWsUrl(),
      reconnectDelay: 3000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
      // en cada conexión y reconexión, el token de ese momento: sin token sigue sirviendo para los /topic públicos
      beforeConnect: () => {
        const token = getAccessToken();
        if (this.client) {
          this.client.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
        }
      },
      onConnect: () => {
        const hadPriorConnection = this.wasConnected;
        this.setConnected(true);
        this.wasConnected = true;

        // las suscripciones de una conexión anterior murieron con ella: sin esto resubscribeTopics las saltearía
        this.stompSubscriptions.clear();
        this.resubscribeTopics();

        if (hadPriorConnection) {
          this.notifyReconnectAll();
        }
      },
      onDisconnect: () => {
        this.setConnected(false);
      },
      onWebSocketClose: () => {
        this.setConnected(false);
      },
      onStompError: (frame) => {
        console.error('STOMP protocol error:', frame.headers?.message, frame.body);
      },
    });
  }

  public activate() {
    this.initClient();
    if (this.client && !this.client.active) {
      this.client.activate();
    }
  }

  public deactivate() {
    if (this.client && this.client.active) {
      this.client.deactivate();
    }
    this.isConnected = false;
    this.stompSubscriptions.clear();
  }

  /**
   * Al iniciar o cerrar sesión: la sesión STOMP queda a nombre de quien se conectó, así que hay que volver a
   * conectar para que la cola de notificaciones sea la del usuario nuevo (o para dejar de recibirla).
   */
  public async reconectar() {
    if (!this.client || !this.client.active) return;
    await this.client.deactivate();
    this.stompSubscriptions.clear();
    this.client.activate();
  }

  private setConnected(conectado: boolean) {
    if (this.isConnected === conectado) return;
    this.isConnected = conectado;
    this.estadoListeners.forEach((cb) => {
      try {
        cb(conectado);
      } catch (err) {
        console.error('Error en el aviso del estado de la conexión:', err);
      }
    });
  }

  /** Avisa cada vez que la conexión se cae o vuelve (HU-809). Devuelve cómo dejar de escuchar. */
  public onEstadoConexion(cb: (conectado: boolean) => void): () => void {
    this.estadoListeners.add(cb);
    return () => {
      this.estadoListeners.delete(cb);
    };
  }

  private resubscribeTopics() {
    if (!this.client || !this.client.connected) return;

    for (const torneoId of this.torneoListeners.keys()) {
      this.setupStompSubscription(`/topic/torneos/${torneoId}`, (payload) => {
        this.emitTorneoLocal(torneoId, payload);
      });
    }

    for (const rifaId of this.rifaListeners.keys()) {
      this.setupStompSubscription(`/topic/rifas/${rifaId}`, (payload) => {
        this.emitRifaLocal(rifaId, payload);
      });
    }

    if (this.notificacionListeners.size > 0 && getAccessToken()) {
      this.setupStompSubscription(COLA_NOTIFICACIONES, (payload) => this.emitNotificacionLocal(payload));
    }
  }

  /** Las notificaciones del usuario logueado en vivo (HU-808). Devuelve cómo dejar de escuchar. */
  public subscribeToNotificaciones(onNotificacion: (notificacion: Notificacion) => void): () => void {
    this.notificacionListeners.add(onNotificacion);
    if (!this.isTestMode) {
      this.activate();
      if (this.client?.connected && getAccessToken()) {
        this.setupStompSubscription(COLA_NOTIFICACIONES, (payload) => this.emitNotificacionLocal(payload));
      }
    }

    return () => {
      this.notificacionListeners.delete(onNotificacion);
      if (this.notificacionListeners.size === 0) {
        const sub = this.stompSubscriptions.get(COLA_NOTIFICACIONES);
        if (sub) {
          sub.unsubscribe();
          this.stompSubscriptions.delete(COLA_NOTIFICACIONES);
        }
      }
    };
  }

  private emitNotificacionLocal(payload: unknown) {
    this.notificacionListeners.forEach((cb) => {
      try {
        cb(payload as Notificacion);
      } catch (err) {
        console.error('Error en el aviso de una notificación:', err);
      }
    });
  }

  private setupStompSubscription(destination: string, handler: (payload: unknown) => void) {
    if (!this.client || !this.client.connected) return;
    if (this.stompSubscriptions.has(destination)) return;

    const sub = this.client.subscribe(destination, (message: IMessage) => {
      try {
        const data = JSON.parse(message.body);
        handler(data);
      } catch (e) {
        console.warn(`Error al procesar mensaje STOMP en ${destination}:`, e);
      }
    });

    this.stompSubscriptions.set(destination, sub);
  }

  public subscribeToTorneo(torneoId: number, callbacks: TorneoSubscriptionCallbacks): () => void {
    if (!this.torneoListeners.has(torneoId)) {
      this.torneoListeners.set(torneoId, new Set());
    }
    this.torneoListeners.get(torneoId)!.add(callbacks);

    const destination = `/topic/torneos/${torneoId}`;
    if (!this.isTestMode) {
      this.activate();
      if (this.client?.connected) {
        this.setupStompSubscription(destination, (payload) => {
          this.emitTorneoLocal(torneoId, payload);
        });
      }
    }

    return () => {
      const listeners = this.torneoListeners.get(torneoId);
      if (listeners) {
        listeners.delete(callbacks);
        if (listeners.size === 0) {
          this.torneoListeners.delete(torneoId);
          const sub = this.stompSubscriptions.get(destination);
          if (sub) {
            sub.unsubscribe();
            this.stompSubscriptions.delete(destination);
          }
        }
      }
    };
  }

  public subscribeToRifa(rifaId: number, callbacks: RifaSubscriptionCallbacks): () => void {
    if (!this.rifaListeners.has(rifaId)) {
      this.rifaListeners.set(rifaId, new Set());
    }
    this.rifaListeners.get(rifaId)!.add(callbacks);

    const destination = `/topic/rifas/${rifaId}`;
    if (!this.isTestMode) {
      this.activate();
      if (this.client?.connected) {
        this.setupStompSubscription(destination, (payload) => {
          this.emitRifaLocal(rifaId, payload);
        });
      }
    }

    return () => {
      const listeners = this.rifaListeners.get(rifaId);
      if (listeners) {
        listeners.delete(callbacks);
        if (listeners.size === 0) {
          this.rifaListeners.delete(rifaId);
          const sub = this.stompSubscriptions.get(destination);
          if (sub) {
            sub.unsubscribe();
            this.stompSubscriptions.delete(destination);
          }
        }
      }
    };
  }

  private emitTorneoLocal(torneoId: number, payload: unknown) {
    const listeners = this.torneoListeners.get(torneoId);
    if (!listeners) return;

    let normalized: TorneoWebSocketMessage;
    const p = payload as Record<string, unknown> | null;
    if (p && Array.isArray(p.rondas) && !p.bracket) {
      normalized = {
        torneoId,
        bracket: payload as BracketTorneo,
        ...p,
      };
    } else {
      normalized = {
        torneoId,
        ...(p ?? {}),
      };
    }

    listeners.forEach((cb) => {
      try {
        cb.onMessage(normalized);
      } catch (err) {
        console.error('Error en callback de suscripción al torneo:', err);
      }
    });
  }

  private emitRifaLocal(rifaId: number, payload: unknown) {
    const listeners = this.rifaListeners.get(rifaId);
    if (!listeners) return;

    const p = (payload as Record<string, unknown> | null) ?? {};
    const normalized: RifaWebSocketMessage = {
      rifaId,
      ...p,
    };

    listeners.forEach((cb) => {
      try {
        cb.onMessage(normalized);
      } catch (err) {
        console.error('Error en callback de suscripción a la rifa:', err);
      }
    });
  }

  private notifyReconnectAll() {
    this.torneoListeners.forEach((listeners) => {
      listeners.forEach((cb) => {
        try {
          cb.onReconnect?.();
        } catch (err) {
          console.error('Error en onReconnect del torneo:', err);
        }
      });
    });

    this.rifaListeners.forEach((listeners) => {
      listeners.forEach((cb) => {
        try {
          cb.onReconnect?.();
        } catch (err) {
          console.error('Error en onReconnect de la rifa:', err);
        }
      });
    });
  }

  // --- Testing y Simulación ---
  /** Cuántos escuchan el torneo. Los tests lo esperan antes de simular un mensaje (ver `src/test/tiempoReal.ts`). */
  public suscripcionesAlTorneo(torneoId: number): number {
    return this.torneoListeners.get(torneoId)?.size ?? 0;
  }

  public suscripcionesALaRifa(rifaId: number): number {
    return this.rifaListeners.get(rifaId)?.size ?? 0;
  }

  public suscripcionesANotificaciones(): number {
    return this.notificacionListeners.size;
  }

  public mockEmitTorneoEvent(torneoId: number, payload: unknown) {
    this.emitTorneoLocal(torneoId, payload);
  }

  public mockEmitRifaEvent(rifaId: number, payload: unknown) {
    this.emitRifaLocal(rifaId, payload);
  }

  public mockEmitNotificacion(notificacion: Notificacion) {
    this.emitNotificacionLocal(notificacion);
  }

  public mockDisconnect() {
    this.setConnected(false);
    this.wasConnected = true;
  }

  public mockReconnect() {
    this.setConnected(true);
    this.notifyReconnectAll();
  }

  public isConnectedStatus(): boolean {
    return this.isConnected;
  }

  public reset() {
    this.torneoListeners.clear();
    this.rifaListeners.clear();
    this.notificacionListeners.clear();
    this.stompSubscriptions.clear();
    this.estadoListeners.clear();
    this.wasConnected = false;
    this.isConnected = this.isTestMode;
  }
}

export const websocketService = new WebSocketService();

export const subscribeToTorneo = (
  torneoId: number,
  callbacks: TorneoSubscriptionCallbacks
): (() => void) => websocketService.subscribeToTorneo(torneoId, callbacks);

export const subscribeToRifa = (
  rifaId: number,
  callbacks: RifaSubscriptionCallbacks
): (() => void) => websocketService.subscribeToRifa(rifaId, callbacks);

export const onEstadoConexion = (cb: (conectado: boolean) => void): (() => void) =>
  websocketService.onEstadoConexion(cb);

export const mockEmitTorneoEvent = (torneoId: number, payload: unknown): void =>
  websocketService.mockEmitTorneoEvent(torneoId, payload);

export const mockEmitRifaEvent = (rifaId: number, payload: unknown): void =>
  websocketService.mockEmitRifaEvent(rifaId, payload);

export const mockDisconnect = (): void => websocketService.mockDisconnect();

export const mockReconnect = (): void => websocketService.mockReconnect();

export const resetRealtime = (): void => websocketService.reset();
