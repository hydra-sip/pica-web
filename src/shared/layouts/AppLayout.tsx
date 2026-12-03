import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { alertaFraudeApi, EVENTO_ALERTAS_ACTUALIZADAS } from '../../api/alertaFraudeApi';
import { EVENTO_DESIGNACIONES_ACTUALIZADAS, torneoApi } from '../../api/torneoApi';
import { useAuth } from '../../auth/hooks/useAuth';
import { ToastNotificacion } from '../../notificaciones/components/ToastNotificacion';
import { useNotificaciones } from '../../notificaciones/useNotificaciones';
import { AvisoDeNavegacion } from '../components/AvisoDeNavegacion';
import { ScrollAlInicio } from '../components/ScrollAlInicio';
import { Footer } from '../components/Footer';
import { IncompleteProfileBanner } from '../components/IncompleteProfileBanner';
import { IconoCampana, IconoEscudo, IconoPuntos, IconoSalir, IconoSitio } from '../ui/Iconos';
import { LogoPica } from '../ui/LogoPica';
import { ItemNavegacion, NAVEGACION, porGrupo, Seccion } from './navegacion';
import './AppLayout.css';

const MAX_ITEMS_CELULAR = 5;

interface AppLayoutProps {
  seccion: Seccion;
}

/**
 * Layout de toda la app, como en el Figma: sidebar de 240 px en escritorio y barra inferior en el
 * celular (desde 768 px cambia). Los ítems salen de NAVEGACION según la sesión y los permisos.
 */
/**
 * Cuántas designaciones de árbitro tiene el usuario, cuántas esperan respuesta (HU-807) y cuántas objeciones esperan
 * su laudo (PICA-491): es el aviso en la plataforma. Se vuelve a pedir al cambiar de pantalla, al responder una y
 * cuando llega una objeción, así el número cambia enseguida.
 */
const useDesignaciones = (conSesion: boolean, pathname: string) => {
  const [cuenta, setCuenta] = useState({ total: 0, pendientes: 0, objeciones: 0 });
  useEffect(() => {
    if (!conSesion) {
      setCuenta({ total: 0, pendientes: 0, objeciones: 0 });
      return;
    }
    let vigente = true;
    const consultar = () => {
      torneoApi
        .misDesignaciones()
        .then((d) => {
          if (!vigente) return;
          setCuenta({
            total: d.length,
            pendientes: d.filter((x) => x.estado === 'PENDIENTE').length,
            objeciones: d.reduce((suma, x) => suma + (x.objecionesPendientes ?? 0), 0),
          });
        })
        .catch(() => {
          // Sin el número el menú sigue andando: no hace falta avisar.
        });
    };
    consultar();
    window.addEventListener(EVENTO_DESIGNACIONES_ACTUALIZADAS, consultar);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO_DESIGNACIONES_ACTUALIZADAS, consultar);
    };
  }, [conSesion, pathname]);
  return cuenta;
};

/** Cuántas alertas de fraude esperan revisión en el backoffice (HU-705 / PICA-417). */
const useAlertasPendientes = (activo: boolean, pathname: string) => {
  const [pendientes, setPendientes] = useState(0);
  useEffect(() => {
    if (!activo) {
      setPendientes(0);
      return;
    }
    let vigente = true;
    const consultar = () => {
      alertaFraudeApi
        .listar({ estado: 'PENDIENTE' }, 0, 1)
        .then((res) => {
          if (vigente) setPendientes(res.page?.totalElements ?? res.content.length);
        })
        .catch(() => {
          // Si falla la consulta del contador, el menú sigue navegable.
        });
    };
    consultar();
    window.addEventListener(EVENTO_ALERTAS_ACTUALIZADAS, consultar);
    return () => {
      vigente = false;
      window.removeEventListener(EVENTO_ALERTAS_ACTUALIZADAS, consultar);
    };
  }, [activo, pathname]);
  return pendientes;
};

export const AppLayout: React.FC<AppLayoutProps> = ({ seccion }) => {
  const { user, isAuthenticated, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const designaciones = useDesignaciones(isAuthenticated, pathname);
  const alertasPendientes = useAlertasPendientes(
    seccion === 'admin' && isAuthenticated && hasPermission('ALERTA_FRAUDE_REVISAR'),
    pathname
  );
  // HU-808: la campana es de las notificaciones del usuario; las designaciones del árbitro van con su escudo
  const notificaciones = useNotificaciones(isAuthenticated ? user?.id : undefined, pathname);

  const visible = (item: ItemNavegacion) =>
    (!item.soloConSesion || isAuthenticated) &&
    (!item.soloSinSesion || !isAuthenticated) &&
    (!item.soloConDesignaciones || designaciones.total > 0) &&
    (!item.permisos || hasPermission(item.permisos));
  const items = NAVEGACION[seccion].filter(visible);
  // Si no entran todos en la barra de abajo, los últimos van al panel de "Más"
  const conMas = items.length > MAX_ITEMS_CELULAR;
  const itemsBarra = conMas ? items.slice(0, MAX_ITEMS_CELULAR - 1) : items;
  const itemsMas = conMas ? items.slice(MAX_ITEMS_CELULAR - 1) : [];
  const [masAbierto, setMasAbierto] = useState(false);

  useEffect(() => {
    setMasAbierto(false);
  }, [pathname]);
  // el número del escudo: las que esperan respuesta más las objeciones por resolver
  const porAtender = designaciones.pendientes + designaciones.objeciones;
  const detalleDesignaciones =
    `${designaciones.pendientes} sin responder` +
    (designaciones.objeciones > 0
      ? ` y ${designaciones.objeciones} ${designaciones.objeciones === 1 ? 'objeción' : 'objeciones'} por resolver`
      : '');

  const salir = async () => {
    await logout();
    navigate('/auth/login');
  };

  const rol = user?.roles?.[0]?.nombreAmigable || user?.roles?.[0]?.nombre || user?.role;
  const nombre = user?.name || user?.username || '';
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const enlace = (item: ItemNavegacion, clase: string) => (
    <NavLink key={item.ruta} to={item.ruta} end={item.exacta} className={({ isActive }) => `${clase}${isActive ? ' activo' : ''}`}>
      {item.icono}
      <span>{item.texto}</span>
      {item.soloConDesignaciones && porAtender > 0 && (
        <span className="app-contador" aria-label={detalleDesignaciones}>
          {porAtender}
        </span>
      )}
      {item.ruta === '/notificaciones' && notificaciones.noLeidas > 0 && (
        <span className="app-contador" aria-label={`${notificaciones.noLeidas} sin leer`}>
          {notificaciones.noLeidas}
        </span>
      )}
      {item.ruta === '/admin/alertas' && alertasPendientes > 0 && (
        <span className="app-contador" aria-label={`${alertasPendientes} pendientes`}>
          {alertasPendientes}
        </span>
      )}
    </NavLink>
  );

  return (
    <div className="app">
      <ScrollAlInicio />
      <aside className="app-sidebar">
        <Link to="/" className="app-logo">
          <LogoPica className="app-logo-icono" />
          <span className="app-logo-texto">PICA</span>
          {seccion === 'admin' && <span className="app-logo-seccion">Backoffice</span>}
        </Link>

        <nav aria-label="Navegación principal" className="app-sidebar-nav">
          {porGrupo(seccion, items).map(({ grupo, items: delGrupo }) =>
            grupo ? (
              <div key={grupo} className="app-sidebar-grupo" role="group" aria-labelledby={`grupo-${grupo}`}>
                <span id={`grupo-${grupo}`} className="app-sidebar-grupo-titulo">
                  {grupo}
                </span>
                {delGrupo.map((item) => enlace(item, 'app-sidebar-item'))}
              </div>
            ) : (
              <div key="sin-grupo" className="app-sidebar-grupo">
                {delGrupo.map((item) => enlace(item, 'app-sidebar-item'))}
              </div>
            )
          )}
          {seccion === 'admin' && (
            <Link to="/" className="app-sidebar-item">
              <IconoSitio />
              <span>Volver al sitio</span>
            </Link>
          )}
        </nav>

        {isAuthenticated && user && (
          <div className="app-usuario">
            <span className="app-avatar" aria-hidden="true">
              {iniciales || '?'}
            </span>
            <span className="app-usuario-datos">
              <strong>{nombre}</strong>
              {rol && <small>{rol}</small>}
            </span>
            <button type="button" className="app-salir" onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión">
              <IconoSalir />
            </button>
          </div>
        )}
      </aside>

      <div className="app-cuerpo">
        <header className="app-barra-celular">
          <Link to="/" className="app-logo">
            <LogoPica className="app-logo-icono" />
            <span className="app-logo-texto">PICA</span>
          </Link>
          <span style={{ display: 'flex', gap: 'var(--space-1)' }}>
            {seccion === 'admin' && (
              <Link to="/" className="app-boton-icono" aria-label="Volver al sitio" title="Volver al sitio">
                <IconoSitio />
              </Link>
            )}
            {designaciones.total > 0 && (
              // En el celular la barra de abajo no llega a "Designaciones": va arriba, con el escudo de la sidebar
              <Link
                to="/mis-designaciones"
                className="app-boton-icono app-campana"
                aria-label={`Designaciones: ${detalleDesignaciones}`}
                title="Designaciones"
              >
                <IconoEscudo />
                {porAtender > 0 && <span className="app-contador">{porAtender}</span>}
              </Link>
            )}
            {isAuthenticated && (
              <Link
                to="/notificaciones"
                className="app-boton-icono app-campana"
                aria-label={`Notificaciones: ${notificaciones.noLeidas} sin leer`}
                title="Notificaciones"
              >
                <IconoCampana />
                {notificaciones.noLeidas > 0 && <span className="app-contador">{notificaciones.noLeidas}</span>}
              </Link>
            )}
            {isAuthenticated && (
              <button type="button" className="app-boton-icono" onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión">
                <IconoSalir />
              </button>
            )}
          </span>
        </header>

        <IncompleteProfileBanner />

        <main className={`app-contenido app-contenido-${seccion}`}>
          <AvisoDeNavegacion />
          <Outlet />
        </main>
        {seccion === 'sitio' && <Footer />}
      </div>

      <nav aria-label="Navegación principal" className="app-barra-inferior">
        {itemsBarra.map((item) => enlace(item, 'app-barra-item'))}
        {conMas && (
          <button
            type="button"
            className={`app-barra-item${masAbierto ? ' activo' : ''}`}
            onClick={() => setMasAbierto(!masAbierto)}
            aria-expanded={masAbierto}
          >
            <IconoPuntos />
            <span>Más</span>
          </button>
        )}
      </nav>

      {masAbierto && (
        <div className="app-mas-fondo" onClick={() => setMasAbierto(false)}>
          <nav aria-label="Más opciones" className="app-mas-panel" onClick={(e) => e.stopPropagation()}>
            {itemsMas.map((item) => enlace(item, 'app-mas-item'))}
          </nav>
        </div>
      )}

      {notificaciones.recienLlegada && (
        <ToastNotificacion notificacion={notificaciones.recienLlegada} onCerrar={notificaciones.cerrarToast} />
      )}
    </div>
  );
};
