import {
  IconoAlerta,
  IconoBackoffice,
  IconoBilletera,
  IconoCampana,
  IconoConfiguracion,
  IconoDocumento,
  IconoEscudo,
  IconoEscudoCheck,
  IconoExplorar,
  IconoIngresar,
  IconoPanel,
  IconoPerfil,
  IconoPersonas,
  IconoPronosticos,
  IconoRifas,
  IconoRoles,
  IconoTicket,
  IconoTorneos,
  IconoTrofeo,
  IconoUsuarios,
} from '../ui/Iconos';

export type Seccion = 'sitio' | 'admin';

export interface ItemNavegacion {
  ruta: string;
  texto: string;
  icono: React.ReactNode;
  // Sin permisos: lo ve cualquiera; con permisos: alcanza con tener uno
  permisos?: string[];
  soloConSesion?: boolean;
  soloSinSesion?: boolean;
  // Solo a quien tiene designaciones de árbitro (HU-807): no hay un permiso propio del árbitro
  soloConDesignaciones?: boolean;
  // La ruta activa tiene que ser exactamente esta (para '/' y '/admin')
  exacta?: boolean;
  // El título bajo el que va en la sidebar (uno de GRUPOS); sin grupo, va arriba de todo
  grupo?: string;
}

/** Los grupos de la sidebar, en orden. La barra de abajo del celular no los usa: sigue el orden de NAVEGACION. */
export const GRUPOS: Record<Seccion, string[]> = {
  sitio: ['Descubrir', 'Mi actividad', 'Gestión', 'Cuenta'],
  admin: ['Usuarios', 'Revisión', 'Rifas', 'Sistema'],
};

/** Los ítems visibles, juntos por grupo y en el orden de GRUPOS; los grupos que quedan vacíos no aparecen. */
export const porGrupo = (
  seccion: Seccion,
  items: ItemNavegacion[]
): { grupo: string | null; items: ItemNavegacion[] }[] =>
  [null, ...GRUPOS[seccion]]
    .map((grupo) => ({ grupo, items: items.filter((item) => (item.grupo ?? null) === grupo) }))
    .filter((g) => g.items.length > 0);

export const PERMISOS_BACKOFFICE = [
  'USUARIO_VER',
  'ROL_VER',
  'PERSONA_VER',
  'PARAMETRO_ADMINISTRAR',
  'CANCELACION_REVISAR',
  'RECLAMO_RESOLVER',
  // HU-704: el libro de auditoría
  'AUDITORIA_VER',
  // HU-705: panel de alertas de fraude
  'ALERTA_FRAUDE_REVISAR',
  // las ventas de rifas
  'RIFA_ADMINISTRAR',
];

/**
 * Ítems de cada sección, en orden. Una pantalla nueva (Rifas, Mis torneos...) suma acá su línea.
 * En el celular la barra inferior muestra hasta 5; en escritorio la sidebar muestra todos.
 */
export const NAVEGACION: Record<Seccion, ItemNavegacion[]> = {
  sitio: [
    { ruta: '/', texto: 'Explorar', icono: <IconoExplorar />, exacta: true, grupo: 'Descubrir' },
    // HU-306 / T306-2: Pronósticos y ranking de torneos
    { ruta: '/pronosticos', texto: 'Pronósticos', icono: <IconoPronosticos />, grupo: 'Descubrir' },
    // PICA-221: las rifas en venta, para cualquiera
    { ruta: '/rifas', texto: 'Rifas', icono: <IconoRifas />, exacta: true, grupo: 'Descubrir' },
    // HU-602 / T602-3: Mi billetera con saldos, movimientos y cargas
    {
      ruta: '/billetera',
      texto: 'Billetera',
      icono: <IconoBilletera />,
      soloConSesion: true,
      grupo: 'Mi actividad',
    },
    // HU-404: los tickets que compró el usuario
    {
      ruta: '/mis-tickets',
      texto: 'Mis tickets',
      icono: <IconoTicket />,
      soloConSesion: true,
      grupo: 'Mi actividad',
    },
    // HU-505 / T505-1: Portal público de verificación de sorteos
    {
      ruta: '/verificacion',
      texto: 'Verificación',
      icono: <IconoEscudoCheck />,
      grupo: 'Descubrir',
    },
    // HU-209: las inscripciones propias y las de las nóminas donde figuro. Va después de los cinco que entran
    // en la barra de abajo del celular, para no desplazar ninguno; ahí se llega desde Perfil
    {
      ruta: '/mis-inscripciones',
      grupo: 'Mi actividad',
      texto: 'Mis inscripciones',
      icono: <IconoTrofeo />,
      soloConSesion: true,
    },
    // PICA-202: TORNEO_GESTIONAR lo tienen ORGANIZADOR y ADMINISTRADOR
    {
      ruta: '/mis-torneos',
      grupo: 'Gestión',
      texto: 'Mis torneos',
      icono: <IconoTorneos />,
      permisos: ['TORNEO_GESTIONAR'],
    },
    // HU-807: las designaciones del árbitro, con cuántas esperan respuesta
    {
      ruta: '/mis-designaciones',
      grupo: 'Gestión',
      texto: 'Designaciones',
      icono: <IconoEscudo />,
      soloConDesignaciones: true,
    },
    // PICA-227: RIFA_GESTIONAR lo tienen ORGANIZADOR y ADMINISTRADOR
    {
      ruta: '/mis-rifas',
      texto: 'Mis rifas',
      icono: <IconoRifas />,
      permisos: ['RIFA_GESTIONAR'],
      grupo: 'Gestión',
    },
    {
      ruta: '/mi-perfil',
      texto: 'Perfil',
      icono: <IconoPerfil />,
      soloConSesion: true,
      grupo: 'Cuenta',
    },
    // HU-808: el centro de notificaciones. En el celular no entra en la barra de abajo: está en la campana de arriba
    {
      ruta: '/notificaciones',
      texto: 'Notificaciones',
      icono: <IconoCampana />,
      soloConSesion: true,
      grupo: 'Mi actividad',
    },
    {
      ruta: '/admin',
      grupo: 'Cuenta',
      texto: 'Backoffice',
      icono: <IconoBackoffice />,
      permisos: PERMISOS_BACKOFFICE,
    },
    {
      ruta: '/auth/login',
      texto: 'Ingresar',
      icono: <IconoIngresar />,
      soloSinSesion: true,
      grupo: 'Cuenta',
    },
  ],
  admin: [
    { ruta: '/admin', texto: 'Panel', icono: <IconoPanel />, exacta: true },
    {
      ruta: '/admin/usuarios',
      grupo: 'Usuarios',
      texto: 'Usuarios',
      icono: <IconoUsuarios />,
      permisos: ['USUARIO_VER'],
    },
    {
      ruta: '/admin/roles',
      texto: 'Roles',
      icono: <IconoRoles />,
      permisos: ['ROL_VER'],
      grupo: 'Usuarios',
    },
    {
      ruta: '/admin/personas',
      grupo: 'Usuarios',
      texto: 'Personas',
      icono: <IconoPersonas />,
      permisos: ['PERSONA_VER'],
    },
    {
      ruta: '/admin/cancelaciones',
      grupo: 'Revisión',
      texto: 'Cancelaciones',
      icono: <IconoDocumento />,
      permisos: ['CANCELACION_REVISAR'],
    },
    {
      ruta: '/admin/parametros',
      grupo: 'Sistema',
      texto: 'Parámetros',
      icono: <IconoConfiguracion />,
      permisos: ['PARAMETRO_ADMINISTRAR'],
    },
    {
      ruta: '/admin/reclamos',
      grupo: 'Revisión',
      texto: 'Reclamos',
      icono: <IconoAlerta />,
      permisos: ['RECLAMO_RESOLVER'],
    },
    {
      ruta: '/admin/rifas/ventas',
      grupo: 'Rifas',
      texto: 'Ventas de rifas',
      icono: <IconoRifas />,
      permisos: ['RIFA_ADMINISTRAR'],
    },
    {
      ruta: '/admin/alertas',
      grupo: 'Revisión',
      texto: 'Alertas',
      icono: <IconoAlerta />,
      permisos: ['ALERTA_FRAUDE_REVISAR'],
    },
    {
      ruta: '/admin/auditoria',
      grupo: 'Sistema',
      texto: 'Auditoría',
      icono: <IconoEscudoCheck />,
      permisos: ['AUDITORIA_VER'],
    },
  ],
};
