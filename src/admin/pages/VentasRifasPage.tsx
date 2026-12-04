import React, { useEffect, useState } from 'react';
import { PageResponse } from '../../api/usuarioApi';
import { EstadoVenta, FiltrosVentasRifa, VentaRifa, ventasRifaApi } from '../../api/ventasRifaApi';
import { descargarArchivo, FormatoArchivo } from '../../shared/descargarArchivo';
import { fechaHora, pesos } from '../../shared/formato';
import { mensajeDeError } from '../../shared/mensajesError';
import { Badge, Button, Card, Field, Input, Select, Table } from '../../shared/ui';
import { IconoDescargar } from '../../shared/ui/Iconos';
import './VentasRifasPage.css';

const TAMANIO_PAGINA = 20;

/** Espera después de la última tecla antes de buscar, como el buscador de torneos. */
const ESPERA_MS = 300;

const SIN_FILTROS: FiltrosVentasRifa = {};

/**
 * Las ventas de todas las rifas en el backoffice: un número vendido por fila, con su comprador. Los textos filtran al
 * dejar de escribir y el estado y las fechas al cambiar; la descarga en CSV o PDF baja lo filtrado, sin paginar.
 */
export const VentasRifasPage: React.FC = () => {
  // lo que se está escribiendo y lo que ya se aplicó: la tabla y la descarga usan lo aplicado
  const [formulario, setFormulario] = useState<FiltrosVentasRifa>(SIN_FILTROS);
  const [filtros, setFiltros] = useState<FiltrosVentasRifa>(SIN_FILTROS);
  const [pagina, setPagina] = useState(0);
  const [resultado, setResultado] = useState<PageResponse<VentaRifa> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bajando, setBajando] = useState<FormatoArchivo | null>(null);

  useEffect(() => {
    let vigente = true;
    setError(null);
    ventasRifaApi
      .listar(filtros, pagina, TAMANIO_PAGINA)
      .then((r) => vigente && setResultado(r))
      .catch(
        (err) => vigente && setError(mensajeDeError(err, 'No se pudieron cargar las ventas.'))
      );
    return () => {
      vigente = false;
    };
  }, [filtros, pagina]);

  useEffect(() => {
    if (formulario === filtros) return;
    const espera = setTimeout(() => {
      setFiltros(formulario);
      setPagina(0);
    }, ESPERA_MS);
    return () => clearTimeout(espera);
  }, [formulario, filtros]);

  /** Los textos esperan a que se deje de escribir; el estado y las fechas se aplican en el momento. */
  const cambiar =
    (campo: keyof FiltrosVentasRifa, enElMomento = false) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const nuevo = { ...formulario, [campo]: e.target.value || undefined };
      setFormulario(nuevo);
      if (enElMomento) {
        setFiltros(nuevo);
        setPagina(0);
      }
    };

  const limpiar = () => {
    setFormulario(SIN_FILTROS);
    setFiltros(SIN_FILTROS);
    setPagina(0);
  };

  const descargar = async (formato: FormatoArchivo) => {
    setBajando(formato);
    setError(null);
    try {
      descargarArchivo(await ventasRifaApi.archivo(filtros, formato), `ventas-rifas.${formato}`);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron descargar las ventas.'));
    } finally {
      setBajando(null);
    }
  };

  const hayFiltros = Object.values(formulario).some((v) => v);
  const total = resultado?.page.totalElements ?? 0;
  const totalPaginas = resultado?.page.totalPages ?? 1;
  const primero = total === 0 ? 0 : pagina * TAMANIO_PAGINA + 1;
  const ultimo = Math.min((pagina + 1) * TAMANIO_PAGINA, total);

  return (
    <div className="ventas-rifas-page">
      <header className="ventas-rifas-encabezado">
        <div>
          <h1>Ventas de rifas</h1>
          <p className="ventas-rifas-subtitulo">
            Cada número vendido con quién lo compró, del más nuevo al más viejo. Los filtros se
            combinan.
          </p>
        </div>
        <div className="ventas-rifas-descargas">
          {(['csv', 'pdf'] as const).map((formato) => (
            <Button
              key={formato}
              size="sm"
              variant="secondary"
              loading={bajando === formato}
              disabled={bajando !== null || total === 0}
              onClick={() => void descargar(formato)}
            >
              <IconoDescargar size={16} /> Descargar {formato.toUpperCase()}
            </Button>
          ))}
        </div>
      </header>

      <Card>
        <div className="ventas-rifas-filtros" role="search" aria-label="Filtros de las ventas">
          <Field label="Rifa">
            <Input
              value={formulario.rifa ?? ''}
              placeholder="Título de la rifa"
              onChange={cambiar('rifa')}
            />
          </Field>
          <Field label="Organizador">
            <Input
              value={formulario.organizador ?? ''}
              placeholder="Nombre o @usuario"
              onChange={cambiar('organizador')}
            />
          </Field>
          <Field label="Comprador">
            <Input
              value={formulario.comprador ?? ''}
              placeholder="Nombre, @usuario o DNI"
              onChange={cambiar('comprador')}
            />
          </Field>
          <Field label="Estado">
            <Select value={formulario.estado ?? ''} onChange={cambiar('estado', true)}>
              <option value="">Todos</option>
              <option value="VENDIDO">Vendidos</option>
              <option value="REINTEGRADO">Reintegrados</option>
            </Select>
          </Field>
          <Field label="Desde">
            <Input
              type="date"
              value={formulario.desde ?? ''}
              max={formulario.hasta || undefined}
              onChange={cambiar('desde', true)}
            />
          </Field>
          <Field label="Hasta">
            <Input
              type="date"
              value={formulario.hasta ?? ''}
              min={formulario.desde || undefined}
              onChange={cambiar('hasta', true)}
            />
          </Field>
        </div>
        {hayFiltros && (
          <div className="ventas-rifas-limpiar">
            <Button size="sm" variant="ghost" onClick={limpiar}>
              Limpiar filtros
            </Button>
          </div>
        )}
      </Card>

      {error && (
        <div className="alerta alerta-peligro" role="alert">
          {error}
        </div>
      )}

      {resultado === null && !error && <p>Cargando...</p>}

      {resultado !== null && resultado.content.length === 0 && (
        <Card>
          <p className="ventas-rifas-vacia">No hay ventas que cumplan con los filtros.</p>
        </Card>
      )}

      {resultado !== null && resultado.content.length > 0 && (
        <>
          <Table caption="Ventas de rifas, de la más nueva a la más vieja">
            <thead>
              <tr>
                <th>Comprado el</th>
                <th>Rifa</th>
                <th>Número</th>
                <th>Ticket</th>
                <th>Comprador</th>
                <th>Organizador</th>
                <th style={{ textAlign: 'right' }}>Precio</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {resultado.content.map((v) => (
                <tr key={`${v.rifaId}-${v.numero}`}>
                  <td className="ventas-rifas-fecha">{fechaHora(v.compradoEn)}</td>
                  <td>{v.rifaTitulo}</td>
                  <td>{v.numero}</td>
                  <td>{v.ticketCodigo}</td>
                  <td>
                    <span className="ventas-rifas-principal">{v.compradorNombre}</span>
                    <span className="ventas-rifas-secundaria">
                      @{v.compradorUsername}
                      {v.compradorDocumento && ` · ${v.compradorDocumento}`}
                    </span>
                  </td>
                  <td>
                    <span className="ventas-rifas-principal">{v.organizadorNombre}</span>
                    <span className="ventas-rifas-secundaria">@{v.organizadorUsername}</span>
                  </td>
                  <td style={{ textAlign: 'right' }}>{pesos(v.precio)}</td>
                  <td>
                    <Badge tone={v.estado === 'VENDIDO' ? 'exito' : 'aviso'}>
                      {ESTADO[v.estado]}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>

          <div className="ventas-rifas-paginacion">
            <span>
              Mostrando {primero} a {ultimo} de {total} ventas
            </span>
            <nav aria-label="Paginación" className="ventas-rifas-paginas">
              <Button
                size="sm"
                variant="secondary"
                disabled={pagina === 0}
                onClick={() => setPagina(pagina - 1)}
              >
                &laquo; Anterior
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={pagina + 1 >= totalPaginas}
                onClick={() => setPagina(pagina + 1)}
              >
                Siguiente &raquo;
              </Button>
            </nav>
          </div>
        </>
      )}
    </div>
  );
};

const ESTADO: Record<EstadoVenta, string> = {
  VENDIDO: 'Vendido',
  REINTEGRADO: 'Reintegrado',
};
