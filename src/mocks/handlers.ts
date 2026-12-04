import { http, HttpResponse } from 'msw';
import { adminHandlers } from './adminHandlers';
import { crearAlertaFraudeHandlers } from './alertaFraudeHandlers';
import { parametroHandlers } from './parametroHandlers';
import { crearReclamoAdminHandlers } from './reclamoAdminHandlers';
import { auditoriaHandlers } from './auditoriaHandlers';
import { ventasRifaHandlers } from './ventasRifaHandlers';
import { crearInscripcionesHandlers } from './inscripcionesHandlers';
import { pronosticoHandlers } from './pronosticoHandlers';
import { torneoHandlers } from './torneoHandlers';
import { verificacionHandlers } from './verificacionHandlers';
import { ticketHandlers } from './ticketHandlers';
import { billeteraHandlers } from './billeteraHandlers';
import { cancelacionHandlers } from './cancelacionHandlers';
import { sancionHandlers } from './sancionHandlers';
import { perfilJugadorHandlers } from './perfilJugadorHandlers';
import { crearNotificacionHandlers } from './notificacionHandlers';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

// El admin es Super Usuario: tiene los 13 permisos del seed V4, el de parámetros de V35, el de auditoría de V49 y el
// de bloqueo de V58, como en el back
const PERMISOS_SUPER_USUARIO = [
  'USUARIO_VER',
  'USUARIO_CREAR',
  'USUARIO_EDITAR',
  'USUARIO_ELIMINAR',
  'PERSONA_VER',
  'PERSONA_CREAR',
  'PERSONA_EDITAR',
  'PERSONA_ELIMINAR',
  'ROL_VER',
  'ROL_CREAR',
  'ROL_EDITAR',
  'ROL_ELIMINAR',
  'ROL_ASIGNAR',
  'PARAMETRO_ADMINISTRAR',
  'RECLAMO_RESOLVER',
  'AUDITORIA_VER',
  'USUARIO_BLOQUEAR',
  'ALERTA_FRAUDE_REVISAR',
  'RIFA_ADMINISTRAR',
];

// El PARTICIPANTE puede inscribirse a torneos (seed del back); el organizador de los mocks no.
const PERMISOS_PARTICIPANTE = ['INSCRIPCION_GESTIONAR'];

// Perfil del usuario de la sesión según openapi.yaml; es el que devuelve GET /me hasta que alguien inicia sesión.
const USUARIO_INICIAL = {
  usuario: {
    id: 1,
    username: 'admin',
    email: 'admin@pica.edu.ar',
    estado: 'ACTIVO',
    tieneContrasena: true,
  },
  persona: {
    nombres: 'Administrador',
    apellidos: 'PICA',
    tipoDoc: 'DNI',
    nroDoc: '30111222',
    fechaNacimiento: '1990-01-01',
    domicilioPostal: 'Av. Constitución 1234, Luján',
    telefono: '1122334455',
  },
  roles: [{ id: 1, nombre: 'SUPER_USUARIO', nombreAmigable: 'Super Usuario' }],
  permisos: [...PERMISOS_SUPER_USUARIO],
  datosCompletos: true,
};

// El refresh token vive en localStorage y sobrevive a recargar la página; el usuario de los mocks también tiene
// que sobrevivir, si no al escribir una URL a mano /me devolvería otra vez al admin.
const CLAVE_USUARIO_MOCK = 'pica_mock_usuario';

const usuarioGuardado = (): typeof USUARIO_INICIAL | null => {
  try {
    const guardado = localStorage.getItem(CLAVE_USUARIO_MOCK);
    return guardado ? (JSON.parse(guardado) as typeof USUARIO_INICIAL) : null;
  } catch {
    return null;
  }
};

let mockCurrentUserState = usuarioGuardado() ?? USUARIO_INICIAL;

export const getUsuarioActualMock = () => mockCurrentUserState;

const establecerUsuario = (usuario: typeof USUARIO_INICIAL) => {
  mockCurrentUserState = usuario;
  try {
    localStorage.setItem(CLAVE_USUARIO_MOCK, JSON.stringify(usuario));
  } catch {
    // sin localStorage (por ejemplo, navegación privada): el usuario dura lo que dure la página
  }
};

export const handlers = [
  // Backoffice (usuarios, personas, roles y permisos) según el contrato
  ...adminHandlers,
  // Alertas de fraude en admin (HU-705 / PICA-417)
  ...crearAlertaFraudeHandlers(() => mockCurrentUserState),
  // Parámetros de la plataforma (HU-702)
  ...parametroHandlers,
  // Reclamos de rifas y resolución en el admin (HU-706 / PICA-340)
  ...crearReclamoAdminHandlers(() => mockCurrentUserState),
  // Centro de notificaciones del usuario logueado (HU-808)
  ...crearNotificacionHandlers(() => mockCurrentUserState),
  // Libro de auditoría (HU-704)
  ...auditoriaHandlers,
  ...ventasRifaHandlers,
  // Inscripción en dos pasos: el capitán es el usuario logueado de estos mocks. Va antes que los torneos
  // públicos: atiende los slugs de sus escenarios y deja pasar los que no conoce.
  ...crearInscripcionesHandlers(() => mockCurrentUserState),

  // Torneos públicos (HU-208 / T208-2)
  ...torneoHandlers,

  // Pronósticos y Ranking (HU-306 / T306-2)
  ...pronosticoHandlers,

  // Verificación pública de sorteos (HU-505 / T505-1)
  ...verificacionHandlers,

  // Tickets de rifa y reclamos (HU-506 / T506-2)
  ...ticketHandlers,

  // Billetera virtual y movimientos (HU-602 / T602-3)
  ...billeteraHandlers,
  ...cancelacionHandlers,
  ...sancionHandlers,
  // HU-801: el perfil público del jugador
  ...perfilJugadorHandlers,

  // Auth: Registro Endpoint (POST /auth/registro) -> 201 { id }
  http.post(`${API_URL}/auth/registro`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      username?: string;
      email?: string;
      password?: string;
      nombres?: string;
      apellidos?: string;
    };

    if (body.username === 'duplicado') {
      return new HttpResponse(
        JSON.stringify({
          status: 409,
          codigo: 'USERNAME_DUPLICADO',
          detail: 'El nombre de usuario ya se encuentra registrado.',
        }),
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    if (body.email === 'existente@pica.edu.ar' || body.email === 'admin@pica.edu.ar') {
      return new HttpResponse(
        JSON.stringify({
          status: 409,
          codigo: 'EMAIL_DUPLICADO',
          detail: 'Este correo electrónico ya se encuentra registrado.',
        }),
        { status: 409, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    if (body.username === 'invalido') {
      return new HttpResponse(
        JSON.stringify({
          status: 400,
          codigo: 'VALIDACION',
          detail: 'Error de validación en los datos ingresados.',
          errores: [
            {
              campo: 'username',
              codigo: 'LONGITUD',
              mensaje: 'El nombre de usuario debe tener al menos 3 caracteres.',
            },
          ],
        }),
        { status: 400, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    return new HttpResponse(JSON.stringify({ id: Date.now() }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  }),

  // Auth: Verificar Correo Endpoint (GET /auth/verificar?token=) -> 204 No Content
  http.get(`${API_URL}/auth/verificar`, ({ request }) => {
    const url = new URL(request.url);
    const token = url.searchParams.get('token');

    if (!token || token === 'expired-token' || token === 'invalid-token') {
      return new HttpResponse(
        JSON.stringify({
          status: 400,
          codigo: token === 'expired-token' ? 'TOKEN_EXPIRADO' : 'TOKEN_INVALIDO',
          detail: 'El enlace de verificación es inválido o ha expirado.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    return new HttpResponse(null, { status: 204 });
  }),

  // Auth: Reenviar verificación (POST /auth/reenviar-verificacion) -> 202 siempre, exista o no el mail
  http.post(`${API_URL}/auth/reenviar-verificacion`, () => new HttpResponse(null, { status: 202 })),

  // Auth: Login Endpoint (POST /auth/login) -> { accessToken, refreshToken, tokenType, expiresIn }
  http.post(`${API_URL}/auth/login`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      identificador?: string;
      password?: string;
    };

    const id = body.identificador || '';

    if (id === 'noverificado@pica.edu.ar') {
      return new HttpResponse(
        JSON.stringify({
          status: 403,
          codigo: 'EMAIL_NO_VERIFICADO',
          detail:
            'Tu cuenta aún no ha sido verificada. Revisá tu casilla de correo para activarla.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    if (id === 'bloqueado@pica.edu.ar') {
      return new HttpResponse(
        JSON.stringify({
          status: 403,
          codigo: 'USUARIO_BLOQUEADO',
          detail: 'Tu cuenta ha sido bloqueada. Por favor, contactá al administrador.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    if ((id === 'admin@pica.edu.ar' || id === 'admin') && body.password === 'admin123') {
      establecerUsuario({
        usuario: {
          id: 1,
          username: 'admin',
          email: 'admin@pica.edu.ar',
          estado: 'ACTIVO',
          tieneContrasena: true,
        },
        persona: {
          nombres: 'Administrador',
          apellidos: 'PICA',
          tipoDoc: 'DNI',
          nroDoc: '30111222',
          fechaNacimiento: '1990-01-01',
          domicilioPostal: 'Av. Constitución 1234, Luján',
          telefono: '1122334455',
        },
        roles: [{ id: 1, nombre: 'SUPER_USUARIO', nombreAmigable: 'Super Usuario' }],
        permisos: [...PERMISOS_SUPER_USUARIO],
        datosCompletos: true,
      });

      return HttpResponse.json({
        accessToken: 'mock-jwt-access-token-admin-12345',
        refreshToken: 'mock-jwt-refresh-token-admin-67890',
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    }

    if ((id === 'organizador@pica.edu.ar' || id === 'organizador') && body.password === 'org123') {
      establecerUsuario({
        usuario: {
          id: 4,
          username: 'organizador',
          email: 'organizador@pica.edu.ar',
          estado: 'ACTIVO',
          tieneContrasena: true,
        },
        persona: {
          nombres: 'Organizador',
          apellidos: 'Eventos',
          tipoDoc: 'DNI',
          nroDoc: '34555666',
          fechaNacimiento: '1987-03-20',
          domicilioPostal: 'Mitre 200, Luján',
          telefono: '1133221100',
        },
        roles: [{ id: 4, nombre: 'ORGANIZADOR', nombreAmigable: 'Organizador de Eventos' }],
        // TORNEO_GESTIONAR, como el rol ORGANIZADOR del back: entra a Mis torneos y a la consola
        permisos: ['USUARIO_VER', 'PERSONA_VER', 'TORNEO_GESTIONAR'],
        datosCompletos: true,
      });

      return HttpResponse.json({
        accessToken: 'mock-jwt-access-token-organizador-12345',
        refreshToken: 'mock-jwt-refresh-token-organizador-67890',
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    }

    // SOPORTE (HU-605, HU-706 y HU-703): revisa las cancelaciones con gastos, resuelve reclamos y bloquea usuarios
    if (
      (id === 'soporte@pica.edu.ar' || id === 'soporte') &&
      (body.password === 'sop123' || body.password === 'soporte123')
    ) {
      establecerUsuario({
        usuario: {
          id: 5,
          username: 'soporte',
          email: 'soporte@pica.edu.ar',
          estado: 'ACTIVO',
          tieneContrasena: true,
        },
        persona: {
          nombres: 'Sofía',
          apellidos: 'Soporte',
          tipoDoc: 'DNI',
          nroDoc: '36777888',
          fechaNacimiento: '1990-08-10',
          domicilioPostal: 'Rivadavia 300, Luján',
          telefono: '1155667788',
        },
        roles: [{ id: 5, nombre: 'SOPORTE', nombreAmigable: 'Soporte' }],
        permisos: [
          'CANCELACION_REVISAR',
          'RECLAMO_RESOLVER',
          'AUDITORIA_VER',
          'USUARIO_VER',
          'USUARIO_BLOQUEAR',
          'ALERTA_FRAUDE_REVISAR',
          'RIFA_ADMINISTRAR',
        ],
        datosCompletos: true,
      });

      return HttpResponse.json({
        accessToken: 'mock-jwt-access-token-soporte-12345',
        refreshToken: 'mock-jwt-refresh-token-soporte-67890',
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    }

    if ((id === 'user@pica.edu.ar' || id === 'usuario') && body.password === 'user123') {
      establecerUsuario({
        usuario: {
          id: 2,
          username: 'usuario',
          email: 'user@pica.edu.ar',
          estado: 'ACTIVO',
          tieneContrasena: true,
        },
        persona: {
          nombres: 'Usuario',
          apellidos: 'PICA',
          tipoDoc: 'DNI',
          nroDoc: '38123456',
          fechaNacimiento: '1995-05-15',
          domicilioPostal: 'San Martín 500, Luján',
          telefono: '1144556677',
        },
        roles: [{ id: 2, nombre: 'PARTICIPANTE', nombreAmigable: 'Participante Estándar' }],
        permisos: [...PERMISOS_PARTICIPANTE],
        datosCompletos: true,
      });

      return HttpResponse.json({
        accessToken: 'mock-jwt-access-token-user-12345',
        refreshToken: 'mock-jwt-refresh-token-user-67890',
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    }

    if (id && body.password) {
      establecerUsuario({
        usuario: {
          id: 3,
          username: id.split('@')[0],
          email: id.includes('@') ? id : `${id}@pica.edu.ar`,
          estado: 'ACTIVO',
          tieneContrasena: true,
        },
        persona: {
          nombres: id.split('@')[0],
          apellidos: 'Usuario',
          tipoDoc: 'DNI',
          nroDoc: '',
          fechaNacimiento: '',
          domicilioPostal: '',
          telefono: '',
        },
        roles: [{ id: 2, nombre: 'PARTICIPANTE', nombreAmigable: 'Participante' }],
        permisos: [...PERMISOS_PARTICIPANTE],
        datosCompletos: false,
      });

      return HttpResponse.json({
        accessToken: `mock-jwt-access-token-${Date.now()}`,
        refreshToken: `mock-jwt-refresh-token-${Date.now()}`,
        tokenType: 'Bearer',
        expiresIn: 3600,
      });
    }

    return new HttpResponse(
      JSON.stringify({
        status: 401,
        codigo: 'CREDENCIALES_INVALIDAS',
        detail: 'Usuario/email o contraseña incorrectos.',
      }),
      { status: 401, headers: { 'Content-Type': 'application/problem+json' } }
    );
  }),

  // Auth: OAuth2 Code Exchange (POST /auth/exchange)
  http.post(`${API_URL}/auth/exchange`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { code?: string };

    if (!body.code || body.code === 'invalid-code') {
      return new HttpResponse(
        JSON.stringify({
          status: 400,
          codigo: 'CODIGO_INVALIDO',
          detail: 'El código de autorización OAuth es inválido o ha expirado.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    // Usuario Google que nace sin datos completos (requiere nroDoc, fechaNacimiento, domicilioPostal, telefono)
    establecerUsuario({
      usuario: {
        id: 10,
        username: 'google_user',
        email: 'google.user@pica.edu.ar',
        estado: 'ACTIVO',
        tieneContrasena: false,
      },
      persona: {
        nombres: 'Usuario Google',
        apellidos: 'PICA',
        tipoDoc: 'DNI',
        nroDoc: '',
        fechaNacimiento: '',
        domicilioPostal: '',
        telefono: '',
      },
      roles: [{ id: 2, nombre: 'PARTICIPANTE', nombreAmigable: 'Participante' }],
      permisos: [],
      datosCompletos: false,
    });

    return HttpResponse.json({
      accessToken: 'mock-oauth-access-token-google-888',
      refreshToken: 'mock-oauth-refresh-token-google-888',
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
  }),

  // User Me Profile Endpoint (GET /me) -> OpenAPI User object
  http.get(`${API_URL}/me`, ({ request }) => {
    const authHeader = request.headers.get('Authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return new HttpResponse(
        JSON.stringify({
          status: 401,
          codigo: 'CREDENCIALES_INVALIDAS',
          detail: 'No autorizado. Token de acceso faltante.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    return HttpResponse.json(mockCurrentUserState);
  }),

  // User Persona Profile Update (PUT /me)
  http.put(`${API_URL}/me`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      nombres?: string;
      apellidos?: string;
      tipoDoc?: string;
      nroDoc?: string;
      fechaNacimiento?: string;
      domicilioPostal?: string;
      telefono?: string;
    };

    const newPersona = {
      ...mockCurrentUserState.persona,
      ...body,
    };

    const hasDoc = Boolean(newPersona.nroDoc && newPersona.nroDoc.trim().length > 0);
    const hasFecha = Boolean(
      newPersona.fechaNacimiento && newPersona.fechaNacimiento.trim().length > 0
    );
    const hasDom = Boolean(
      newPersona.domicilioPostal && newPersona.domicilioPostal.trim().length > 0
    );
    const hasTel = Boolean(newPersona.telefono && newPersona.telefono.trim().length > 0);

    establecerUsuario({
      ...mockCurrentUserState,
      persona: newPersona,
      datosCompletos: hasDoc && hasFecha && hasDom && hasTel,
    });

    return HttpResponse.json(mockCurrentUserState);
  }),

  // Auth: Change Password (PUT /me/password según contrato OpenAPI)
  http.put(`${API_URL}/me/password`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      passwordActual?: string;
      passwordNueva?: string;
    };

    if (body.passwordActual === 'wrong') {
      return new HttpResponse(
        JSON.stringify({
          status: 400,
          codigo: 'PASSWORD_ACTUAL_INCORRECTA',
          detail: 'La contraseña actual ingresada es incorrecta.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    return HttpResponse.json({ message: 'Contraseña actualizada exitosamente' });
  }),

  // Auth: Refresh Token (POST /auth/refresh)
  http.post(`${API_URL}/auth/refresh`, async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as { refreshToken?: string };

    if (!body.refreshToken || body.refreshToken === 'expired-token') {
      return new HttpResponse(
        JSON.stringify({
          status: 401,
          codigo: 'REFRESH_INVALIDO',
          detail: 'Refresh token expirado o inválido.',
        }),
        { status: 401, headers: { 'Content-Type': 'application/problem+json' } }
      );
    }

    return HttpResponse.json({
      accessToken: `mock-jwt-access-token-refreshed-${Date.now()}`,
      refreshToken: `mock-jwt-refresh-token-refreshed-${Date.now()}`,
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
  }),

  // Auth: Logout (POST /auth/logout)
  http.post(`${API_URL}/auth/logout`, () => {
    try {
      localStorage.removeItem(CLAVE_USUARIO_MOCK);
    } catch {
      // sin localStorage no hay nada que limpiar
    }
    mockCurrentUserState = USUARIO_INICIAL;
    return HttpResponse.json({ message: 'Sesión cerrada exitosamente' });
  }),
];
