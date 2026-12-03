import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { PartidoDetalle } from '../../api/partidoApi';
import {
  ArbitroDetalle,
  BracketTorneo,
  EstadoTorneo,
  GruposTorneo,
  ReprogramacionDetalle,
  torneoApi,
  TorneoInformacion,
} from '../../api/torneoApi';
import { useTorneoRealtime } from '../../realtime/useTorneoRealtime';
import { ObjecionesTorneo } from '../../partidos/components/ObjecionesTorneo';
import { sinFechaParaJugar } from '../../partidos/formato';
import { mensajeDeError } from '../../shared/mensajesError';
import { Badge, Button, Card } from '../../shared/ui';
import { ArbitrosDeLaConsola, motivoSinArbitro } from '../components/ArbitrosDeLaConsola';
import { Bracket } from '../components/Bracket';
import { CancelarTorneo } from '../components/CancelarTorneo';
import { CheckinTorneo } from '../components/CheckinTorneo';
import { DiscordTorneo } from '../components/DiscordTorneo';
import { GruposDelTorneo } from '../components/GruposDelTorneo';
import { HonorariosDelTorneo } from '../components/HonorariosDelTorneo';
import { EstadoDeLaCancelacion } from '../components/EstadoDeLaCancelacion';
import { HistorialReprogramaciones } from '../components/HistorialReprogramaciones';
import { ReprogramarTorneo } from '../components/ReprogramarTorneo';
import { InscripcionesDelTorneo } from '../components/InscripcionesDelTorneo';
import { CalificarJugadores } from '../../reputacion/components/CalificarJugadores';
import { SancionesDelTorneo } from '../../reputacion/components/SancionesDelTorneo';
import { ProgramacionPartido } from '../components/ProgramacionPartido';
import { RifaDelTorneo } from '../components/RifaDelTorneo';
import { CustodiaDelEvento } from '../../billetera/components/CustodiaDelEvento';
import { RepartoDeLaLiquidacion } from '../../billetera/components/RepartoDeLaLiquidacion';
import { PanelFinancieroDelTorneo } from '../../billetera/components/PanelFinancieroDelTorneo';
import { LibroDeIngresos } from '../../billetera/components/LibroDeIngresos';
import { abreviarHash, ESTADO_TORNEO_UI, participantes, TONO_ESTADO_TORNEO } from '../formato';
import { fechaHora } from '../../shared/formato';
import '../torneos.css';

const conResultados = (bracket: BracketTorneo): boolean =>
  bracket.rondas.some((r) =>
    r.partidos.some((p) => p.local?.puntaje != null || p.visitante?.puntaje != null)
  );

/**
 * Consola del torneo (wireframe "Consola Operativa del Torneo", PICA-217): el bracket y el botón para sortearlo con
 * la inscripción cerrada, o para volver a sortearlo mientras no haya resultados. Con la inscripción abierta, el
 * organizador la cierra desde acá (HU-206); cerrada, se ve cuándo y el sello de la lista. Abajo, las inscripciones.
 * Con el bracket sorteado, las objeciones del torneo (PICA-247). La ventana de check-in del torneo y la fecha de cada
 * partido, en el bracket (HU-308). Si el torneo tiene rifa, lo que lleva vendido y su pozo (HU-406). Lo cobrado, en
 * custodia hasta que el torneo termine (HU-603), y los honorarios arbitrales que se depositan ahí (HU-604). Qué
 * respondió cada árbitro designado, que se actualiza solo: sin uno que haya aceptado no se sortea (PICA-490).
 *
 * Dos pestañas (HU-608): Gestión, con todo lo de arriba, y Panel financiero, con los indicadores, la custodia, el
 * reparto de la liquidación y la descarga de la liquidación final.
 */
export const TorneoConsolaPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [torneo, setTorneo] = useState<TorneoInformacion | null>(null);
  const [bracket, setBracket] = useState<BracketTorneo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<{ tipo: 'exito' | 'error'; texto: string } | null>(null);
  const [sorteando, setSorteando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [confirmandoCierre, setConfirmandoCierre] = useState(false);
  /** Cambia para volver a pedir las inscripciones: el cierre cancela las pendientes. */
  const [recargaInscripciones, setRecargaInscripciones] = useState(0);
  const [recargaSanciones, setRecargaSanciones] = useState(0);
  const [pestana, setPestana] = useState<'gestion' | 'finanzas'>('gestion');
  /** Con fase de grupos (CR-02): los grupos como llegaron, para contar los partidos sin fecha. */
  const [grupos, setGrupos] = useState<GruposTorneo | null>(null);
  /** Las inscripciones confirmadas, para no cerrar por debajo del mínimo (PICA-447); null hasta saberlo. */
  const [confirmadas, setConfirmadas] = useState<number | null>(null);
  /** Los cambios de fecha (CR-01); si no se pudieron traer, la consola sigue igual. */
  const [reprogramaciones, setReprogramaciones] = useState<ReprogramacionDetalle[]>([]);
  /** Los designados y qué respondieron (PICA-490); null si no se pudieron traer: el back igual frena el sorteo. */
  const [arbitros, setArbitros] = useState<ArbitroDetalle[] | null>(null);
  const [recargaArbitros, setRecargaArbitros] = useState(0);

  const recargarConsola = useCallback(() => {
    if (!id) return;
    Promise.all([torneoApi.obtener(Number(id)), torneoApi.bracket(Number(id))])
      .then(([t, b]) => {
        setTorneo(t);
        setBracket(b);
      })
      .catch((err) => setError(mensajeDeError(err, 'No se pudo cargar el torneo.')));
    torneoApi
      .reprogramaciones(Number(id))
      .then(setReprogramaciones)
      .catch(() => setReprogramaciones([]));
  }, [id]);

  useEffect(() => {
    recargarConsola();
  }, [recargarConsola]);

  useEffect(() => {
    if (!id) return undefined;
    let vigente = true;
    torneoApi
      .arbitros(Number(id))
      .then((designados) => vigente && setArbitros(designados))
      .catch(() => vigente && setArbitros(null));
    return () => {
      vigente = false;
    };
  }, [id, recargaArbitros]);

  const inscripcionAbierta = torneo?.estado === 'INSCRIPCION_ABIERTA';
  useEffect(() => {
    if (!id || !inscripcionAbierta) return;
    torneoApi
      .inscripciones(Number(id), { estado: 'CONFIRMADA', size: 1 })
      .then((pagina) => setConfirmadas(pagina.page.totalElements))
      // sin el conteo el botón queda habilitado: el back igual rechaza el cierre por debajo del mínimo
      .catch(() => setConfirmadas(null));
  }, [id, inscripcionAbierta, recargaInscripciones]);

  useTorneoRealtime(id ? Number(id) : null, {
    onBracketChange: (nuevoBracket) => {
      setBracket(nuevoBracket);
    },
    onEstadoChange: (nuevoEstado) => {
      setTorneo((prev) => (prev ? { ...prev, estado: nuevoEstado as EstadoTorneo } : prev));
    },
    onActualizar: (data) => {
      // un árbitro aceptó o rechazó: se vuelven a pedir los árbitros, que dicen si ya se puede sortear
      if (data.tipo === 'DESIGNACION_RESPONDIDA') {
        setRecargaArbitros((n) => n + 1);
        return;
      }
      // cambiaron las fechas y quizás se descartó la llave, o alguien se bajó por la nueva fecha (se liberó un lugar
      // y bajó el pozo): se vuelve a pedir todo, también las inscripciones
      if (data.tipo === 'TORNEO_REPROGRAMADO' || data.tipo === 'INSCRIPCION_REINTEGRADA') {
        recargarConsola();
        setRecargaInscripciones((n) => n + 1);
        return;
      }
      if (data.bracket) {
        setBracket(data.bracket);
      }
      if (data.estado) {
        setTorneo((prev) => (prev ? { ...prev, estado: data.estado as EstadoTorneo } : prev));
      }
      if (!data.bracket && !data.estado) {
        recargarConsola();
      }
    },
    onReconnect: () => {
      recargarConsola();
      setRecargaArbitros((n) => n + 1);
    },
  });

  const volver = (
    <Link to="/mis-torneos" className="torneos-volver">
      ← Volver a mis torneos
    </Link>
  );

  if (error) {
    return (
      <div className="torneos-page">
        <div>
          {volver}
          <div className="alerta alerta-peligro" role="alert">
            {error}
          </div>
        </div>
      </div>
    );
  }

  if (!torneo || !bracket) {
    return (
      <div className="torneos-page">
        <p className="torneos-vacio">Cargando torneo...</p>
      </div>
    );
  }

  if (torneo.estado === 'BORRADOR') {
    return <Navigate to={`/torneos/${torneo.id}/editar`} replace />;
  }

  const conGrupos = torneo.formato === 'GRUPOS_Y_ELIMINACION';
  const generado = bracket.rondas.length > 0;
  const puedeGenerar = torneo.estado === 'INSCRIPCION_CERRADA' && !generado;
  // sin un árbitro que haya aceptado el back no sortea (SIN_ARBITROS): se avisa antes de tocar el botón
  const sinArbitro = puedeGenerar && arbitros ? motivoSinArbitro(arbitros) : null;
  // los grupos salen de drand: con la misma lista sale lo mismo, no se vuelven a sortear
  const puedeRegenerar =
    !conGrupos &&
    generado &&
    (torneo.estado === 'INSCRIPCION_CERRADA' || torneo.estado === 'EN_CURSO') &&
    !conResultados(bracket);

  const programable = torneo.estado === 'INSCRIPCION_CERRADA' || torneo.estado === 'EN_CURSO';
  const enCurso = torneo.estado === 'EN_CURSO';
  const deGrupos = (grupos?.grupos ?? []).flatMap((g) => [...g.partidos, ...g.desempate]);
  const sinFecha = enCurso
    ? [...bracket.rondas.flatMap((r) => r.partidos), ...deGrupos].filter(sinFechaParaJugar).length
    : 0;
  // la llave de un torneo con grupos se llena sola cuando terminan los grupos
  const llaveVacia = bracket.rondas.every((r) => r.partidos.every((p) => !p.local && !p.visitante));

  const programado = (partido: PartidoDetalle) =>
    setBracket({
      ...bracket,
      rondas: bracket.rondas.map((r) => ({
        ...r,
        partidos: r.partidos.map((p) =>
          p.id === partido.id ? { ...p, fechaProgramada: partido.fechaProgramada } : p
        ),
      })),
    });

  const sortear = async () => {
    setSorteando(true);
    setMensaje(null);
    try {
      const nuevo = generado
        ? await torneoApi.regenerarBracket(torneo.id)
        : await torneoApi.generarBracket(torneo.id);
      setBracket(nuevo);
      // generarlo pone el torneo EN_CURSO
      setTorneo(await torneoApi.obtener(torneo.id));
      setMensaje({
        tipo: 'exito',
        texto: conGrupos
          ? 'Grupos sorteados: ya están los partidos de cada grupo.'
          : generado
            ? 'Bracket sorteado de nuevo.'
            : 'Bracket generado.',
      });
    } catch (err) {
      setMensaje({ tipo: 'error', texto: mensajeDeError(err, 'No se pudo sortear el bracket.') });
    } finally {
      setSorteando(false);
      setConfirmando(false);
    }
  };

  const cerrarInscripcion = async () => {
    setCerrando(true);
    setMensaje(null);
    try {
      setTorneo(await torneoApi.cerrarInscripcion(torneo.id));
      setMensaje({ tipo: 'exito', texto: 'Inscripción cerrada: la lista quedó fija.' });
    } catch (err) {
      setMensaje({
        tipo: 'error',
        texto: mensajeDeError(err, 'No se pudo cerrar la inscripción.', {
          PARTICIPANTES_INSUFICIENTES: `Hacen falta al menos ${torneo.inscriptosMinimos ?? 2} inscripciones confirmadas para cerrar la inscripción.`,
        }),
      });
      // pudo haberse cerrado sola mientras tanto, por el cupo o por la fecha
      torneoApi
        .obtener(torneo.id)
        .then(setTorneo)
        .catch(() => undefined);
    } finally {
      setCerrando(false);
      setConfirmandoCierre(false);
      setRecargaInscripciones((n) => n + 1);
    }
  };

  const abierta = torneo.estado === 'INSCRIPCION_ABIERTA';
  const cancelable = abierta || programable;
  // PICA-447: por debajo del mínimo no se puede jugar; si vence así, el back cancela el torneo
  const bajoElMinimo =
    confirmadas !== null &&
    torneo.inscriptosMinimos !== null &&
    confirmadas < torneo.inscriptosMinimos;

  const cancelado = (texto: string) => {
    setMensaje({ tipo: 'exito', texto });
    recargarConsola();
    setRecargaInscripciones((n) => n + 1);
  };

  // CR-01: mientras corre el plazo para bajarse no se vuelve a reprogramar ni se cierra la inscripción a mano
  const plazoAbierto = reprogramaciones.some((r) => r.plazoAbierto);
  const reprogramable =
    !plazoAbierto &&
    (abierta || torneo.estado === 'INSCRIPCION_CERRADA' || (enCurso && !conResultados(bracket)));

  const enRevision = torneo.estado === 'CANCELACION_EN_REVISION';
  const encabezado = (
    <header>
      {volver}
      <div className="torneos-titulo-con-chip">
        <h1>{torneo.nombre}</h1>
        <Badge tone={TONO_ESTADO_TORNEO[torneo.estado]}>{ESTADO_TORNEO_UI[torneo.estado]}</Badge>
        {cancelable && (
          <div className="torneos-consola-cancelar">
            <CancelarTorneo torneoId={torneo.id} onCancelado={cancelado} />
          </div>
        )}
      </div>
      <p className="torneos-subtitulo">
        Consola del torneo · {torneo.disciplina} · Hasta {torneo.cupoMaximo}{' '}
        {participantes(torneo.tipoParticipante)}
      </p>
    </header>
  );

  // HU-605: cancelado o en revisión, la consola queda en solo lectura (wireframe «Consola Torneo Cancelado»)
  if (enRevision || torneo.estado === 'CANCELADO') {
    return (
      <div className="torneos-page">
        {encabezado}
        {mensaje && (
          <div
            className={`alerta ${mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-peligro'}`}
            role={mensaje.tipo === 'exito' ? 'status' : 'alert'}
          >
            {mensaje.texto}
          </div>
        )}
        <EstadoDeLaCancelacion torneoId={torneo.id} enRevision={enRevision} />
        <Card>
          <div className="torneos-tarjeta-titulo">
            <h2>Estructura del bracket</h2>
            <span className="torneos-subtitulo">Solo lectura</span>
          </div>
          {generado ? (
            <Bracket bracket={bracket} />
          ) : (
            <p className="torneos-vacio">El torneo no llegó a tener bracket.</p>
          )}
        </Card>
        {torneo.estado === 'CANCELADO' && <CalificarJugadores torneoId={torneo.id} />}
      </div>
    );
  }

  return (
    <div className="torneos-page">
      <header>
        {volver}
        <div className="torneos-titulo-con-chip">
          <h1>{torneo.nombre}</h1>
          <Badge tone={TONO_ESTADO_TORNEO[torneo.estado]}>{ESTADO_TORNEO_UI[torneo.estado]}</Badge>
          {(cancelable || reprogramable) && (
            <div className="torneos-consola-cancelar">
              {reprogramable && (
                <ReprogramarTorneo torneo={torneo} conLlave={generado} onReprogramado={cancelado} />
              )}
              {cancelable && <CancelarTorneo torneoId={torneo.id} onCancelado={cancelado} />}
            </div>
          )}
        </div>
        <p className="torneos-subtitulo">
          Consola del torneo · {torneo.disciplina} · Hasta {torneo.cupoMaximo}{' '}
          {participantes(torneo.tipoParticipante)}
        </p>
      </header>

      <div className="torneos-pestanas" role="tablist" aria-label="Secciones de la consola">
        {(
          [
            ['gestion', 'Gestión'],
            ['finanzas', 'Panel financiero'],
          ] as const
        ).map(([valor, texto]) => (
          <button
            key={valor}
            type="button"
            role="tab"
            aria-selected={pestana === valor}
            className={`torneos-pestana ${pestana === valor ? 'activa' : ''}`}
            onClick={() => setPestana(valor)}
          >
            {texto}
          </button>
        ))}
      </div>

      {pestana === 'finanzas' ? (
        <>
          <PanelFinancieroDelTorneo torneoId={torneo.id} />
          <LibroDeIngresos torneoId={torneo.id} />
          <CustodiaDelEvento evento="torneos" id={torneo.id} />
          <RepartoDeLaLiquidacion evento="torneos" id={torneo.id} />
        </>
      ) : (
        <>
          <Card>
            <div className="torneos-consola-aviso">
              <div>
                <strong>
                  {abierta
                    ? 'La inscripción sigue abierta'
                    : torneo.inscripcionCerradaEn
                      ? `Inscripción cerrada el ${fechaHora(torneo.inscripcionCerradaEn)}`
                      : 'Inscripción cerrada'}
                </strong>
                <p className="torneos-subtitulo">
                  {abierta
                    ? 'Se cierra sola al completarse el cupo o al llegar la fecha de cierre, y el bracket se sortea después.'
                    : conGrupos
                      ? 'Los grupos salen de drand: la ronda quedó fijada al cerrar la inscripción, así que nadie elige la semilla. Cualquiera lo verifica en el portal.'
                      : 'Los cruces y los BYE salen de un sorteo con semilla: queda registrado y cualquiera lo puede recalcular.'}
                </p>
                {torneo.listaHash && (
                  <p className="torneos-subtitulo">
                    Lista sellada:{' '}
                    <code title={torneo.listaHash}>{abreviarHash(torneo.listaHash)}</code>
                  </p>
                )}
                {arbitros && <ArbitrosDeLaConsola torneoId={torneo.id} arbitros={arbitros} />}
                <HistorialReprogramaciones reprogramaciones={reprogramaciones} conRechazos />
              </div>
              <div className="torneos-acciones">
                {abierta && !confirmandoCierre && (
                  <Button
                    onClick={() => setConfirmandoCierre(true)}
                    disabled={bajoElMinimo || plazoAbierto}
                    aria-describedby={
                      plazoAbierto
                        ? 'torneo-plazo-abierto'
                        : bajoElMinimo
                          ? 'torneo-bajo-minimo'
                          : undefined
                    }
                  >
                    Cerrar inscripción
                  </Button>
                )}
                {abierta && plazoAbierto && (
                  <p id="torneo-plazo-abierto" className="torneos-subtitulo">
                    Se puede cerrar cuando venza el plazo para bajarse
                  </p>
                )}
                {abierta && bajoElMinimo && !plazoAbierto && (
                  <p id="torneo-bajo-minimo" className="torneos-subtitulo">
                    Hacen falta al menos {torneo.inscriptosMinimos} inscripciones confirmadas
                  </p>
                )}
                {abierta && confirmandoCierre && (
                  <>
                    <Button
                      variant="ghost"
                      disabled={cerrando}
                      onClick={() => setConfirmandoCierre(false)}
                    >
                      Cancelar
                    </Button>
                    <Button loading={cerrando} onClick={() => void cerrarInscripcion()}>
                      Sí, cerrar la inscripción
                    </Button>
                  </>
                )}
                {puedeGenerar && (
                  <Button
                    loading={sorteando}
                    disabled={sinArbitro !== null}
                    aria-describedby={sinArbitro ? 'torneo-sin-arbitro' : undefined}
                    onClick={() => void sortear()}
                  >
                    {conGrupos ? 'Sortear los grupos' : 'Generar bracket aleatorio'}
                  </Button>
                )}
                {sinArbitro && (
                  <p id="torneo-sin-arbitro" className="torneos-subtitulo">
                    {sinArbitro}
                  </p>
                )}
                {puedeRegenerar && !confirmando && (
                  <Button
                    variant="secondary"
                    disabled={sorteando}
                    onClick={() => setConfirmando(true)}
                  >
                    Regenerar bracket
                  </Button>
                )}
                {puedeRegenerar && confirmando && (
                  <>
                    <Button
                      variant="ghost"
                      disabled={sorteando}
                      onClick={() => setConfirmando(false)}
                    >
                      Cancelar
                    </Button>
                    <Button loading={sorteando} onClick={() => void sortear()}>
                      Sí, sortear de nuevo
                    </Button>
                  </>
                )}
              </div>
            </div>
            {confirmando && (
              <p className="torneos-subtitulo" role="status">
                El sorteo anterior queda en la auditoría junto con el nuevo.
              </p>
            )}
            {confirmandoCierre && (
              <p className="torneos-subtitulo" role="status">
                Es definitivo: la lista queda fija y se cancelan los borradores y las pendientes de
                pago.
              </p>
            )}
            {mensaje && (
              <div
                className={`alerta ${mensaje.tipo === 'exito' ? 'alerta-exito' : 'alerta-peligro'}`}
                role={mensaje.tipo === 'exito' ? 'status' : 'alert'}
              >
                {mensaje.texto}
              </div>
            )}
          </Card>

          <HonorariosDelTorneo torneoId={torneo.id} estado={torneo.estado} />

          <RifaDelTorneo torneoId={torneo.id} />

          <InscripcionesDelTorneo
            torneoId={torneo.id}
            recarga={recargaInscripciones}
            puedeSancionar
            onSancionada={() => setRecargaSanciones((n) => n + 1)}
          />

          <SancionesDelTorneo torneoId={torneo.id} recarga={recargaSanciones} />

          {torneo.estado === 'FINALIZADO' && <CalificarJugadores torneoId={torneo.id} />}

          {conGrupos && generado && (
            <Card>
              <div className="torneos-tarjeta-titulo">
                <h2>Fase de grupos</h2>
                {torneo.slug && <Link to={`/torneos/${torneo.slug}`}>Ver la ficha pública</Link>}
              </div>
              <GruposDelTorneo
                torneoId={torneo.id}
                conEnlaces
                version={bracket}
                onCargados={setGrupos}
                pie={(p) => (
                  <ProgramacionPartido
                    partido={p}
                    editable={programable}
                    resaltarSinFecha={enCurso}
                    inicioTorneo={torneo.fechaInicio}
                    finTorneo={torneo.fechaFin}
                    onProgramado={programado}
                  />
                )}
              />
            </Card>
          )}

          <Card>
            <div className="torneos-tarjeta-titulo">
              <h2>{conGrupos ? 'Llave' : 'Estructura del bracket'}</h2>
              {!conGrupos && torneo.slug && (
                <Link to={`/torneos/${torneo.slug}`}>Ver la ficha pública</Link>
              )}
            </div>
            {conGrupos && generado && llaveVacia && (
              <div className="alerta alerta-info" role="status">
                La llave se arma sola cuando terminan los grupos, con cruces fijos: 1A–2B, 1B–2A…
              </div>
            )}
            {sinFecha > 0 && (
              <div className="alerta alerta-aviso" role="status">
                {sinFecha === 1
                  ? 'Hay 1 partido sin fecha: ponéle una para que se juegue.'
                  : `Hay ${sinFecha} partidos sin fecha: ponéles una para que se jueguen.`}
              </div>
            )}
            {generado ? (
              <Bracket
                bracket={bracket}
                conEnlaces
                pie={(p) => (
                  <ProgramacionPartido
                    partido={p}
                    editable={programable}
                    resaltarSinFecha={enCurso}
                    inicioTorneo={torneo.fechaInicio}
                    finTorneo={torneo.fechaFin}
                    onProgramado={programado}
                  />
                )}
              />
            ) : (
              <p className="torneos-vacio">Todavía no hay bracket.</p>
            )}
          </Card>

          <Card>
            <div className="torneos-tarjeta-titulo">
              <h2>Check-in</h2>
            </div>
            <CheckinTorneo torneo={torneo} onGuardado={setTorneo} />
          </Card>

          <Card>
            <div className="torneos-tarjeta-titulo">
              <h2>Avisos en Discord</h2>
            </div>
            <DiscordTorneo torneo={torneo} onGuardado={setTorneo} />
          </Card>

          {generado && (
            <Card>
              <div className="torneos-tarjeta-titulo">
                <h2>Objeciones</h2>
              </div>
              <ObjecionesTorneo torneoId={torneo.id} />
            </Card>
          )}
        </>
      )}
    </div>
  );
};
