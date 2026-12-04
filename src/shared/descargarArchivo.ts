/** Los formatos en que se bajan los reportes (la liquidación del torneo, las ventas de rifas). */
export type FormatoArchivo = 'csv' | 'pdf';

/** Baja al navegador un archivo que vino de la API (con `comoBlob`). */
export const descargarArchivo = (archivo: Blob, nombre: string) => {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
