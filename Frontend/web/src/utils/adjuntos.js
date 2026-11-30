/* Adjuntos que llegan del servidor como data URL ("data:image/png;base64,...").

   Se decodifican aca mismo, sin fetch(): la politica de seguridad del sitio
   (connect-src) puede bloquear fetch("data:..."), y entonces la descarga fallaba
   con "No se pudo descargar el archivo". */

export function dataUrlABlob(dataUrl) {
  const texto = String(dataUrl ?? "");
  const coma = texto.indexOf(",");
  if (!texto.startsWith("data:") || coma < 0) throw new Error("El archivo adjunto no es valido.");
  const cabecera = texto.slice(5, coma);
  const contenido = texto.slice(coma + 1);
  const tipo = cabecera.split(";")[0] || "application/octet-stream";
  if (/;base64/i.test(cabecera)) {
    const binario = atob(contenido.replace(/\s/g, ""));
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return new Blob([bytes], { type: tipo });
  }
  return new Blob([decodeURIComponent(contenido)], { type: tipo });
}

/* Descarga un adjunto con su nombre. */
export function descargarAdjunto({ nombre, dataUrl }) {
  const direccion = URL.createObjectURL(dataUrlABlob(dataUrl));
  const enlace = document.createElement("a");
  enlace.href = direccion;
  enlace.download = nombre || "adjunto";
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(direccion), 10000);
}
