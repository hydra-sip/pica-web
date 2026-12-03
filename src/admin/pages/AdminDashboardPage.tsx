import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { alertaFraudeApi } from '../../api/alertaFraudeApi';
import { auditoriaApi, RegistroAuditoria } from '../../api/auditoriaApi';
import { cancelacionApi } from '../../api/cancelacionApi';
import { usuarioApi } from '../../api/usuarioApi';
import { torneoApi } from '../../api/torneoApi';
import { useAuth } from '../../auth/hooks/useAuth';
import { fechaHora } from '../../shared/formato';
import { mensajeDeError } from '../../shared/mensajesError';
import { Card } from '../../shared/ui';
import {
  IconoUsuarios,
  IconoTrofeo,
  IconoAlerta,
  IconoBilletera,
  IconoSitio,
  IconoPersonas,
  IconoRoles,
} from '../../shared/ui/Iconos';
import { ACCIONES, entidad, quien } from '../etiquetasAuditoria';
import './AdminDashboardPage.css';

interface MetricaKPI {
  id: string;
  titulo: string;
  valor: string | number;
  detalle: string;
  ruta?: string;
  iconoNode: React.ReactNode;
  badge?: string;
}

const total = (pedido: Promise<{ page?: { totalElements: number } }>) =>
  pedido.then((res) => res.page?.totalElements ?? 0);

const ULTIMOS_MOVIMIENTOS = 5;

export const AdminDashboardPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const veUsuarios = hasPermission('USUARIO_VER');
  const vePersonas = hasPermission('PERSONA_VER');
  const veRoles = hasPermission('ROL_VER');
  const veReclamos = hasPermission('RECLAMO_RESOLVER');
  const veAlertas = hasPermission('ALERTA_FRAUDE_REVISAR');
  const veCancelaciones = hasPermission('CANCELACION_REVISAR');
  const veAuditoria = hasPermission('AUDITORIA_VER');
  const puedeCrearUsuarios = hasPermission('USUARIO_CREAR');

  const [metricas, setMetricas] = useState<MetricaKPI[]>([]);
  const [loading, setLoading] = useState(true);

  // los últimos movimientos del libro de auditoría (HU-704), para quien puede verlo
  const [actividad, setActividad] = useState<RegistroAuditoria[] | null>(null);
  const [errorActividad, setErrorActividad] = useState<string | null>(null);

  useEffect(() => {
    if (!veAuditoria) return;
    auditoriaApi
      .listar({}, 0, ULTIMOS_MOVIMIENTOS)
      .then((pagina) => setActividad(pagina.content))
      .catch((err) =>
        setErrorActividad(mensajeDeError(err, 'No se pudo cargar la actividad reciente.'))
      );
  }, [veAuditoria]);

  // las tarjetas de arriba, cada una con su dato real y solo para quien puede verlo
  useEffect(() => {
    setLoading(true);
    const tarjeta = (pedido: Promise<MetricaKPI>, base: Omit<MetricaKPI, 'valor' | 'detalle'>) =>
      pedido.catch(() => ({ ...base, valor: '-', detalle: 'No se pudo cargar' }));
    const pedidos: Promise<MetricaKPI>[] = [];

    if (veUsuarios) {
      const base = {
        id: 'usuarios',
        titulo: 'Usuarios',
        ruta: '/admin/usuarios',
        iconoNode: <IconoUsuarios size={20} />,
      };
      pedidos.push(
        tarjeta(
          Promise.all([
            total(usuarioApi.getUsuarios({ size: 1 })),
            total(usuarioApi.getUsuarios({ size: 1, estado: 'BLOQUEADO' })),
          ]).then(([usuarios, bloqueados]) => ({
            ...base,
            valor: usuarios,
            detalle:
              bloqueados === 0
                ? 'Ninguno bloqueado'
                : `${bloqueados} ${bloqueados === 1 ? 'bloqueado' : 'bloqueados'}`,
          })),
          base
        )
      );
    }

    const baseTorneos = {
      id: 'torneos',
      titulo: 'Torneos en curso',
      ruta: '/torneos',
      iconoNode: <IconoTrofeo size={20} />,
    };
    pedidos.push(
      tarjeta(
        Promise.all([
          total(torneoApi.getTorneosResumen({ size: 1, estado: 'EN_CURSO' })),
          total(torneoApi.getTorneosResumen({ size: 1, estado: 'INSCRIPCION_ABIERTA' })),
        ]).then(([enCurso, abiertos]) => ({
          ...baseTorneos,
          valor: enCurso,
          detalle: `${abiertos} con la inscripción abierta`,
        })),
        baseTorneos
      )
    );

    // HU-705
    if (veAlertas) {
      const base = {
        id: 'alertas',
        titulo: 'Alertas de fraude',
        ruta: '/admin/alertas',
        iconoNode: <IconoAlerta size={20} />,
      };
      pedidos.push(
        tarjeta(
          total(alertaFraudeApi.listar({ estado: 'PENDIENTE' }, 0, 1)).then((pendientes) => ({
            ...base,
            valor: pendientes,
            detalle: pendientes === 0 ? 'Ninguna por revisar' : 'Pendientes de revisión',
            badge: pendientes > 0 ? 'PENDIENTES' : undefined,
          })),
          base
        )
      );
    }

    // HU-605: lo que espera a soporte
    if (veCancelaciones) {
      const base = {
        id: 'cancelaciones',
        titulo: 'Cancelaciones en revisión',
        ruta: '/admin/cancelaciones',
        iconoNode: <IconoBilletera size={20} />,
      };
      pedidos.push(
        tarjeta(
          total(cancelacionApi.cola(0, 1)).then((enRevision) => ({
            ...base,
            valor: enRevision,
            detalle:
              enRevision === 0 ? 'Ninguna por revisar' : 'Con la plata retenida hasta resolverla',
            badge: enRevision > 0 ? 'PENDIENTES' : undefined,
          })),
          base
        )
      );
    }

    Promise.all(pedidos)
      .then(setMetricas)
      .finally(() => setLoading(false));
  }, [veUsuarios, veAlertas, veCancelaciones]);

  return (
    <div className="panel">
      {/* Cabecera del Dashboard */}
      <div className="panel-header-row">
        <div>
          <h1 className="panel-titulo">Dashboard General</h1>
          <p className="panel-subtitulo">
            Supervisión integral de identidades, torneos, custodia de fondos y auditoría de PICA.
          </p>
        </div>

        <div className="panel-header-actions">
          <Link
            to="/"
            className="btn btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
          >
            <IconoSitio size={16} /> Ver Portal Público
          </Link>
          {puedeCrearUsuarios && (
            <Link
              to="/admin/usuarios"
              className="btn btn-primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
            >
              <span>+</span> Crear usuario
            </Link>
          )}
        </div>
      </div>

      {/* Grid de 4 KPIs Principales */}
      <div className="panel-metricas">
        {metricas.map((m) => {
          const Content = (
            <>
              <div
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
              >
                <span className="panel-metrica-titulo">{m.titulo}</span>
                <div className="panel-metrica-icon-wrap">{m.iconoNode}</div>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: '0.5rem',
                  marginTop: '0.35rem',
                }}
              >
                <span className="panel-metrica-valor">{loading ? '...' : m.valor}</span>
                {m.badge && (
                  <span
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 700,
                      padding: '0.15rem 0.45rem',
                      borderRadius: 'var(--radius-sm)',
                      background: '#fee2e2',
                      color: '#b91c1c',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {m.badge}
                  </span>
                )}
              </div>
              <span className="panel-metrica-detalle">{m.detalle}</span>
            </>
          );

          return m.ruta ? (
            <Link key={m.id} to={m.ruta} className={`card panel-metrica panel-metrica-${m.id}`}>
              {Content}
            </Link>
          ) : (
            <div key={m.id} className={`card panel-metrica panel-metrica-${m.id}`}>
              {Content}
            </div>
          );
        })}
      </div>

      {/* Sección 2: los últimos movimientos del libro de auditoría */}
      {veAuditoria && (
        <section className="panel-seccion" aria-labelledby="actividad-titulo">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <div>
              <h2 id="actividad-titulo" className="panel-seccion-titulo">
                Actividad reciente
              </h2>
              <p
                style={{
                  margin: '0.2rem 0 0',
                  fontSize: '0.82rem',
                  color: 'var(--text-secondary)',
                }}
              >
                Los últimos movimientos del libro de auditoría.
              </p>
            </div>
            <Link to="/admin/auditoria" className="btn btn-sm btn-secondary">
              Ver el libro completo
            </Link>
          </div>

          {errorActividad ? (
            <div className="alerta alerta-peligro" role="alert" style={{ marginTop: '0.75rem' }}>
              {errorActividad}
            </div>
          ) : (
            <div className="card" style={{ padding: 0, overflowX: 'auto', marginTop: '0.75rem' }}>
              <table
                className="tabla-auditoria"
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  textAlign: 'left',
                  fontSize: '0.85rem',
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderBottom: '1px solid var(--border-color)',
                    }}
                  >
                    <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Acción</th>
                    <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Sobre</th>
                    <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Quién</th>
                    <th style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>Fecha y hora</th>
                  </tr>
                </thead>
                <tbody>
                  {actividad === null ? (
                    <tr>
                      <td
                        colSpan={4}
                        style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}
                      >
                        Cargando...
                      </td>
                    </tr>
                  ) : actividad.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        style={{ padding: '0.85rem 1rem', color: 'var(--text-secondary)' }}
                      >
                        Todavía no hay movimientos.
                      </td>
                    </tr>
                  ) : (
                    actividad.map((r) => (
                      <tr
                        key={r.id}
                        style={{ borderBottom: '1px solid var(--border-color-subtle, #f4f4f5)' }}
                      >
                        <td
                          style={{
                            padding: '0.85rem 1rem',
                            fontWeight: 600,
                            color: 'var(--text-primary)',
                          }}
                        >
                          {ACCIONES[r.accion] ?? r.accion}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>
                          <div>{r.descripcion ?? entidad(r)}</div>
                          {r.descripcion && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {entidad(r)}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '0.85rem 1rem' }}>{quien(r) ?? 'Sistema'}</td>
                        <td
                          style={{
                            padding: '0.85rem 1rem',
                            color: 'var(--text-secondary)',
                            fontSize: '0.8rem',
                          }}
                        >
                          {fechaHora(r.fecha)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Sección 3: Accesos Rápidos Operativos */}
      <section className="panel-seccion" aria-labelledby="panel-accesos">
        <h2 id="panel-accesos" className="panel-seccion-titulo">
          Módulos y Gestión Operativa
        </h2>
        <div className="panel-accesos">
          {veUsuarios && (
            <Card className="panel-acceso">
              <Link to="/admin/usuarios" className="panel-acceso-link">
                <span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconoUsuarios size={16} /> Usuarios y Roles
                  </strong>
                  <span className="panel-acceso-texto">
                    Gestión de cuentas, altas, asignación de roles y régimen de sanciones
                  </span>
                </span>
                <span aria-hidden="true" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                  →
                </span>
              </Link>
            </Card>
          )}

          {vePersonas && (
            <Card className="panel-acceso">
              <Link to="/admin/personas" className="panel-acceso-link">
                <span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconoPersonas size={16} /> Padrón de Personas
                  </strong>
                  <span className="panel-acceso-texto">
                    Registro maestro de jugadores, árbitros y documentos de identidad
                  </span>
                </span>
                <span aria-hidden="true" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                  →
                </span>
              </Link>
            </Card>
          )}

          {veRoles && (
            <Card className="panel-acceso">
              <Link to="/admin/roles" className="panel-acceso-link">
                <span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconoRoles size={16} /> Roles y Permisos
                  </strong>
                  <span className="panel-acceso-texto">
                    Matriz de seguridad por módulo, permisos técnicos y roles de sistema
                  </span>
                </span>
                <span aria-hidden="true" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                  →
                </span>
              </Link>
            </Card>
          )}

          {veReclamos && (
            <Card className="panel-acceso">
              <Link to="/admin/reclamos" className="panel-acceso-link">
                <span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconoAlerta size={16} /> Reclamos de Rifas
                  </strong>
                  <span className="panel-acceso-texto">
                    Revisión de disputas sobre sorteos, verificación criptográfica y resolución
                  </span>
                </span>
                <span aria-hidden="true" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                  →
                </span>
              </Link>
            </Card>
          )}

          {veAlertas && (
            <Card className="panel-acceso">
              <Link to="/admin/alertas" className="panel-acceso-link">
                <span>
                  <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <IconoAlerta size={16} /> Alertas de Fraude
                  </strong>
                  <span className="panel-acceso-texto">
                    Detección de conductas sospechosas, detalle de reglas y revisión auditada
                  </span>
                </span>
                <span aria-hidden="true" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                  →
                </span>
              </Link>
            </Card>
          )}

          <Card className="panel-acceso">
            <Link to="/torneos" className="panel-acceso-link">
              <span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <IconoTrofeo size={16} /> Catálogo y Torneos Públicos
                </strong>
                <span className="panel-acceso-texto">
                  Explorar competencias activas, brackets en vivo y valores de pozo
                </span>
              </span>
              <span aria-hidden="true" style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                →
              </span>
            </Link>
          </Card>
        </div>
      </section>
    </div>
  );
};
