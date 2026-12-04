import React, { useState } from 'react';
import { ventasRifaApi } from '../../api/ventasRifaApi';
import { descargarArchivo, FormatoArchivo } from '../../shared/descargarArchivo';
import { mensajeDeError } from '../../shared/mensajesError';
import { Button } from '../../shared/ui';
import { IconoDescargar } from '../../shared/ui/Iconos';

interface DescargaVentasRifaProps {
  rifaId: number;
}

/** Para el organizador: los números vendidos de su rifa con quién los compró, en CSV o PDF. */
export const DescargaVentasRifa: React.FC<DescargaVentasRifaProps> = ({ rifaId }) => {
  const [bajando, setBajando] = useState<FormatoArchivo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const descargar = async (formato: FormatoArchivo) => {
    setBajando(formato);
    setError(null);
    try {
      descargarArchivo(
        await ventasRifaApi.deLaRifa(rifaId, formato),
        `ventas-rifa-${rifaId}.${formato}`
      );
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron descargar las ventas.'));
    } finally {
      setBajando(null);
    }
  };

  return (
    <div className="rifas-descarga-ventas">
      {(['csv', 'pdf'] as const).map((formato) => (
        <Button
          key={formato}
          size="sm"
          variant="secondary"
          loading={bajando === formato}
          disabled={bajando !== null}
          onClick={() => void descargar(formato)}
        >
          <IconoDescargar size={16} /> Vendidos ({formato.toUpperCase()})
        </Button>
      ))}
      {error && (
        <div className="alerta alerta-peligro" role="alert">
          {error}
        </div>
      )}
    </div>
  );
};
