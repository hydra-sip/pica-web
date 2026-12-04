import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { AppLayout } from '../shared/layouts/AppLayout';
import { PERMISOS_BACKOFFICE } from '../shared/layouts/navegacion';
import { HomePage } from '../shared/pages/HomePage';
import { LoginPage } from '../auth/pages/LoginPage';
import { RegisterPage } from '../auth/pages/RegisterPage';
import { CheckEmailPage } from '../auth/pages/CheckEmailPage';
import { VerifyEmailPage } from '../auth/pages/VerifyEmailPage';
import { OAuthCallbackPage } from '../auth/pages/OAuthCallbackPage';
import { ProfilePage } from '../auth/pages/ProfilePage';
import { AdminDashboardPage } from '../admin/pages/AdminDashboardPage';
import { UsuariosPage } from '../admin/pages/UsuariosPage';
import { RolesPage } from '../admin/pages/RolesPage';
import { PersonasPage } from '../admin/pages/PersonasPage';
import { CancelacionesPage } from '../admin/pages/CancelacionesPage';
import { ParametrosPage } from '../admin/pages/ParametrosPage';
import { ReclamosPage } from '../admin/pages/ReclamosPage';
import { ReclamoDetallePage } from '../admin/pages/ReclamoDetallePage';
import { AuditoriaPage } from '../admin/pages/AuditoriaPage';
import { AlertasFraudePage } from '../admin/pages/AlertasFraudePage';
import { VentasRifasPage } from '../admin/pages/VentasRifasPage';
import { NotFoundPage } from '../shared/pages/NotFoundPage';
import { UnauthorizedPage } from '../shared/pages/UnauthorizedPage';
import { RequireAuth } from '../auth/components/RequireAuth';
import { RequirePermiso } from '../auth/components/RequirePermiso';
import { MisRifasPage } from '../rifas/pages/MisRifasPage';
import { RifaFormPage } from '../rifas/pages/RifaFormPage';
import { MisTorneosPage } from '../torneos/pages/MisTorneosPage';
import { TorneoFormPage } from '../torneos/pages/TorneoFormPage';
import { TorneoPublicadoPage } from '../torneos/pages/TorneoPublicadoPage';
import { TorneoConsolaPage } from '../torneos/pages/TorneoConsolaPage';
import { TorneosCatalogoPage } from '../torneos/pages/TorneosCatalogoPage';
import { TorneoDetallePage } from '../torneos/pages/TorneoDetallePage';
import { InscripcionEntradaPage } from '../inscripciones/pages/InscripcionEntradaPage';
import { InscripcionNominaPage } from '../inscripciones/pages/InscripcionNominaPage';
import { MiInscripcionPage } from '../inscripciones/pages/MiInscripcionPage';
import { InscripcionPagoPage } from '../inscripciones/pages/InscripcionPagoPage';
import { PartidoPage } from '../partidos/pages/PartidoPage';
import { ObjecionesTorneoPage } from '../partidos/pages/ObjecionesTorneoPage';
import { DesignacionPage } from '../torneos/pages/DesignacionPage';
import { MisDesignacionesPage } from '../torneos/pages/MisDesignacionesPage';
import { PronosticosPage } from '../pronosticos/pages/PronosticosPage';
import { RifasEnVentaPage } from '../rifas/pages/RifasEnVentaPage';
import { RifaPublicaPage } from '../rifas/pages/RifaPublicaPage';
import { PortalVerificacionPage } from '../verificacion/pages/PortalVerificacionPage';
import { TicketPage } from '../rifas/pages/TicketPage';
import { MisTicketsPage } from '../rifas/pages/MisTicketsPage';
import { NotificacionesPage } from '../notificaciones/pages/NotificacionesPage';
import { MisInscripcionesPage } from '../inscripciones/pages/MisInscripcionesPage';
import { MiBilleteraPage } from '../billetera/pages/MiBilleteraPage';
import { PerfilOrganizadorPage } from '../reputacion/pages/PerfilOrganizadorPage';
import { PerfilJugadorPage } from '../reputacion/pages/PerfilJugadorPage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Sitio: sidebar en escritorio, barra inferior en el celular */}
      <Route path="/" element={<AppLayout seccion="sitio" />}>
        <Route index element={<HomePage />} />
        <Route path="torneos" element={<TorneosCatalogoPage />} />
        <Route path="torneos/:slug" element={<TorneoDetallePage />} />
        {/* HU-806 / PICA-430: Perfil público del organizador */}
        <Route path="organizadores/:id" element={<PerfilOrganizadorPage />} />
        {/* HU-801 / PICA-420: Perfil público del jugador */}
        <Route path="jugadores/:id" element={<PerfilJugadorPage />} />
        {/* HU-306 / T306-2: Pronósticos y ranking */}
        <Route path="pronosticos" element={<PronosticosPage />} />
        {/* Rifas para quien compra (PICA-221): públicas, sin login */}
        <Route path="rifas" element={<RifasEnVentaPage />} />
        <Route path="rifas/:id" element={<RifaPublicaPage />} />
        {/* HU-505 / T505-1: Portal público de verificación criptográfica */}
        <Route path="verificacion" element={<PortalVerificacionPage />} />
        <Route path="auth/login" element={<LoginPage />} />
        <Route path="auth/register" element={<RegisterPage />} />
        <Route path="auth/check-email" element={<CheckEmailPage />} />
        <Route path="verificar" element={<VerifyEmailPage />} />
        <Route path="oauth/callback" element={<OAuthCallbackPage />} />
        <Route path="unauthorized" element={<UnauthorizedPage />} />

        {/* Rutas Autenticadas Públicas / Perfil */}
        <Route element={<RequireAuth />}>
          <Route path="mi-perfil" element={<ProfilePage />} />
          {/* HU-808 / T808-3: el centro de notificaciones del usuario */}
          <Route path="notificaciones" element={<NotificacionesPage />} />
          {/* HU-602 / T602-3: Mi billetera con saldos, movimientos y cargas */}
          <Route path="billetera" element={<MiBilleteraPage />} />
          <Route path="mis-tickets" element={<MisTicketsPage />} />
          {/* HU-209: las inscripciones propias y las de las nóminas donde figuro; alcanza con la sesión */}
          <Route path="mis-inscripciones" element={<MisInscripcionesPage />} />
          {/* HU-404 y HU-506 / T506-2: el ticket con el comprobante y el reclamo; el back pide sesión */}
          <Route path="tickets/:ticketId" element={<TicketPage />} />
          <Route path="rifas/:rifaId/tickets/:ticketId" element={<TicketPage />} />

          {/* Cargar y aceptar el resultado (PICA-243): lo decide el back según el lado del que es capitán */}
          <Route path="partidos/:id" element={<PartidoPage />} />

          {/* HU-807 / PICA-315: el árbitro acepta o rechaza sus designaciones; el back responde solo las suyas */}
          <Route path="mis-designaciones" element={<MisDesignacionesPage />} />
          <Route path="mis-designaciones/:torneoId" element={<DesignacionPage />} />

          {/* Objeciones del torneo (PICA-247): el organizador o un árbitro con permiso; si no, el back responde 403 */}
          <Route path="torneos/:id/objeciones" element={<ObjecionesTorneoPage />} />

          {/* Torneos del organizador (PICA-202, PICA-205): TORNEO_GESTIONAR lo tienen ORGANIZADOR y ADMINISTRADOR */}
          <Route element={<RequirePermiso permisos="TORNEO_GESTIONAR" />}>
            <Route path="mis-torneos" element={<MisTorneosPage />} />
            <Route path="torneos/nuevo" element={<TorneoFormPage />} />
            <Route path="torneos/:id/editar" element={<TorneoFormPage />} />
            <Route path="torneos/:id/publicado" element={<TorneoPublicadoPage />} />
            <Route path="torneos/:id/consola" element={<TorneoConsolaPage />} />
          </Route>

          {/* Rifas del organizador (PICA-227): RIFA_GESTIONAR lo tienen ORGANIZADOR y ADMINISTRADOR */}
          <Route element={<RequirePermiso permisos="RIFA_GESTIONAR" />}>
            <Route path="mis-rifas" element={<MisRifasPage />} />
            <Route path="rifas/nueva" element={<RifaFormPage />} />
            <Route path="rifas/:id/editar" element={<RifaFormPage />} />
          </Route>

          {/* Inscripción en dos pasos (PICA-211): INSCRIPCION_GESTIONAR lo tiene PARTICIPANTE */}
          <Route element={<RequirePermiso permisos="INSCRIPCION_GESTIONAR" />}>
            <Route path="torneos/:slug/inscripcion" element={<InscripcionEntradaPage />} />
            <Route path="inscripciones/:id" element={<MiInscripcionPage />} />
            <Route path="inscripciones/:id/nomina" element={<InscripcionNominaPage />} />
            <Route path="inscripciones/:id/pago" element={<InscripcionPagoPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>

      {/* Layout de Administración Protegido (HU-107 Backoffice Protection) */}
      <Route element={<RequireAuth />}>
        <Route
          element={
            <RequirePermiso permisos={PERMISOS_BACKOFFICE}>
              <AppLayout seccion="admin" />
            </RequirePermiso>
          }
        >
          <Route path="/admin">
            <Route index element={<AdminDashboardPage />} />
            <Route
              path="usuarios"
              element={
                <RequirePermiso permisos="USUARIO_VER">
                  <UsuariosPage />
                </RequirePermiso>
              }
            />
            <Route
              path="roles"
              element={
                <RequirePermiso permisos="ROL_VER">
                  <RolesPage />
                </RequirePermiso>
              }
            />
            <Route
              path="personas"
              element={
                <RequirePermiso permisos="PERSONA_VER">
                  <PersonasPage />
                </RequirePermiso>
              }
            />
            <Route
              path="cancelaciones"
              element={
                <RequirePermiso permisos="CANCELACION_REVISAR">
                  <CancelacionesPage />
                </RequirePermiso>
              }
            />
            <Route
              path="parametros"
              element={
                <RequirePermiso permisos="PARAMETRO_ADMINISTRAR">
                  <ParametrosPage />
                </RequirePermiso>
              }
            />
            <Route
              path="reclamos"
              element={
                <RequirePermiso permisos="RECLAMO_RESOLVER">
                  <ReclamosPage />
                </RequirePermiso>
              }
            />
            <Route
              path="reclamos/:id"
              element={
                <RequirePermiso permisos="RECLAMO_RESOLVER">
                  <ReclamoDetallePage />
                </RequirePermiso>
              }
            />
            <Route
              path="rifas/ventas"
              element={
                <RequirePermiso permisos="RIFA_ADMINISTRAR">
                  <VentasRifasPage />
                </RequirePermiso>
              }
            />
            <Route
              path="auditoria"
              element={
                <RequirePermiso permisos="AUDITORIA_VER">
                  <AuditoriaPage />
                </RequirePermiso>
              }
            />
            <Route
              path="alertas"
              element={
                <RequirePermiso permisos="ALERTA_FRAUDE_REVISAR">
                  <AlertasFraudePage />
                </RequirePermiso>
              }
            />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
};
