import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { h } from "../../layouts/site-layout.js";
import { pedir } from "../../services/http.js";
import { dataUrlABlob } from "../../utils/adjuntos.js";

/* Informe o comunicado de Direccion abierto en un modal centrado, con el fondo
   difuminado. Muestra el texto completo y el archivo adjunto: los PDF y las
   imagenes se ven ahi mismo; cualquier adjunto se puede descargar.

   El adjunto no viaja en la lista (para que sea liviana): se pide al abrir con
   `rutaArchivo` (GET .../archivo, responde { nombre, tipo, dataUrl }). */

const DESTINOS = {
  preceptores: "Para: Preceptoría",
  ambos: "Para: Alumnos y Preceptores",
  docentes: "Para: Docentes",
  alumnos: "Para: Alumnos",
  personal: "Para: Docentes y Preceptores",
  todos: "Para: Toda la comunidad"
};

export function tamanoLegible(bytes) {
  const numero = Number(bytes) || 0;
  if (numero <= 0) return "";
  if (numero < 1024) return `${numero} B`;
  if (numero < 1024 * 1024) return `${(numero / 1024).toFixed(1)} KB`;
  return `${(numero / (1024 * 1024)).toFixed(1)} MB`;
}

function fechaLegible(fecha) {
  const texto = String(fecha ?? "");
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(texto);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : texto;
}

/* Se trabaja con un Blob: los navegadores limitan el tamaño de las data URL.
   Se decodifica sin fetch() (la politica de seguridad del sitio puede bloquearlo). */
async function aBlob(dataUrl) {
  return dataUrlABlob(dataUrl);
}

/* Props para que una tarjeta de informe abra el modal con clic, Enter o Espacio. */
export function propsAbrible(abrir, titulo) {
  return {
    role: "button",
    tabIndex: 0,
    "aria-haspopup": "dialog",
    "aria-label": `Abrir comunicado: ${titulo || "Informe de Dirección"}`,
    onClick: abrir,
    onKeyDown: (evento) => {
      if (evento.target !== evento.currentTarget) return;
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        abrir();
      }
    }
  };
}

const FOCOS = 'button:not([disabled]), a[href], iframe, [tabindex]:not([tabindex="-1"])';

export function InformeModal({ informe, rutaArchivo, onCerrar }) {
  const [adjunto, setAdjunto] = useState({ estado: "inactivo", url: null, nombre: "", tipo: "", error: "" });
  const panel = useRef(null);
  const cerrarRef = useRef(onCerrar);
  cerrarRef.current = onCerrar;

  const archivo = informe?.archivo?.nombre ? informe.archivo : null;
  const descargable = Boolean(archivo && archivo.descargable !== false && rutaArchivo);

  /* Escape cierra, Tab queda dentro del modal, la pagina de atras no se mueve y
     al cerrar el foco vuelve a la tarjeta que lo abrio. */
  useEffect(() => {
    const anterior = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector(".informe-modal__cerrar")?.focus();

    const alTeclear = (evento) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        cerrarRef.current?.();
        return;
      }
      if (evento.key !== "Tab" || !panel.current) return;
      const focos = [...panel.current.querySelectorAll(FOCOS)];
      if (focos.length === 0) return;
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      document.body.style.overflow = overflow;
      if (anterior && typeof anterior.focus === "function") anterior.focus();
    };
  }, []);

  /* Trae el adjunto al abrir y libera la URL temporal al cerrar. */
  useEffect(() => {
    if (!descargable) return undefined;
    let vigente = true;
    let url = null;
    setAdjunto((previo) => ({ ...previo, estado: "cargando", error: "" }));
    pedir(rutaArchivo, { tiempoLimite: 60000 })
      .then(async (respuesta) => {
        const datos = respuesta?.data ?? respuesta;
        if (!datos?.dataUrl) throw new Error("sin datos");
        const blob = await aBlob(datos.dataUrl);
        if (!vigente) return;
        url = URL.createObjectURL(blob);
        setAdjunto({ estado: "listo", url, nombre: datos.nombre || archivo.nombre, tipo: datos.tipo || blob.type || archivo.tipo || "", error: "" });
      })
      .catch((fallo) => {
        if (vigente) {
          setAdjunto({ estado: "error", url: null, nombre: archivo.nombre, tipo: "", error: fallo?.mensaje || "No se pudo abrir el archivo adjunto. Probá de nuevo en un momento." });
        }
      });
    return () => {
      vigente = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [descargable, rutaArchivo]);

  const descargar = () => {
    if (!adjunto.url) return;
    const enlace = document.createElement("a");
    enlace.href = adjunto.url;
    enlace.download = adjunto.nombre || archivo?.nombre || "adjunto";
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
  };

  const esPdf = /pdf/i.test(adjunto.tipo) || /\.pdf$/i.test(adjunto.nombre);
  const esImagen = /^image\//i.test(adjunto.tipo);

  const vistaPrevia = () => {
    if (!archivo) return null;
    if (!descargable) {
      return h("p", { className: "informe-modal__aviso" }, "Este adjunto se cargó antes de guardar archivos en el sistema y no está disponible para abrir.");
    }
    if (adjunto.estado === "cargando" || adjunto.estado === "inactivo") {
      return h("div", { className: "informe-modal__previa informe-modal__previa--cargando", role: "status" }, h("span", { className: "informe-modal__esqueleto" }), "Abriendo el archivo adjunto...");
    }
    if (adjunto.estado === "error") {
      return h("p", { className: "informe-modal__aviso informe-modal__aviso--error", role: "alert" }, adjunto.error);
    }
    if (esPdf) {
      return h("iframe", { className: "informe-modal__previa informe-modal__previa--pdf", src: adjunto.url, title: `Vista previa de ${adjunto.nombre}` });
    }
    if (esImagen) {
      return h("div", { className: "informe-modal__previa informe-modal__previa--imagen" }, h("img", { src: adjunto.url, alt: `Adjunto: ${adjunto.nombre}` }));
    }
    return h("p", { className: "informe-modal__aviso" }, "Este tipo de archivo no se puede ver en el navegador. Descargalo para abrirlo.");
  };

  const contenido = h(
    "div",
    {
      className: "informe-modal",
      onMouseDown: (evento) => {
        if (evento.target === evento.currentTarget) onCerrar?.();
      }
    },
    h(
      "div",
      { className: "informe-modal__panel", ref: panel, role: "dialog", "aria-modal": "true", "aria-labelledby": "informe-modal-titulo" },
      h(
        "header",
        { className: "informe-modal__cabecera" },
        h(
          "div",
          { className: "informe-modal__meta" },
          h("span", { className: `informe-modal__destino informe-modal__destino--${informe?.destinatarios || "preceptores"}` }, DESTINOS[informe?.destinatarios] || "Comunicado"),
          informe?.fecha ? h("span", { className: "informe-modal__fecha" }, `Fecha: ${fechaLegible(informe.fecha)}`) : null
        ),
        h(
          "button",
          { type: "button", className: "informe-modal__cerrar", onClick: onCerrar, "aria-label": "Cerrar comunicado", title: "Cerrar (Esc)" },
          h("svg", { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", "aria-hidden": "true" }, h("path", { d: "M6 6l12 12M18 6L6 18" }))
        )
      ),
      h(
        "div",
        { className: "informe-modal__cuerpo" },
        h("h2", { id: "informe-modal-titulo", className: "informe-modal__titulo" }, informe?.titulo || "Informe de Dirección"),
        h("p", { className: "informe-modal__texto" }, informe?.texto || ""),
        archivo
          ? h(
              "section",
              { className: "informe-modal__adjunto", "aria-label": "Archivo adjunto" },
              h(
                "div",
                { className: "informe-modal__adjunto-fila" },
                h(
                  "div",
                  { className: "informe-modal__adjunto-datos" },
                  h("strong", null, archivo.nombre),
                  archivo.tamano ? h("span", null, tamanoLegible(archivo.tamano)) : null
                ),
                descargable
                  ? h(
                      "button",
                      { type: "button", className: "informe-modal__descargar", onClick: descargar, disabled: adjunto.estado !== "listo" },
                      "Descargar archivo"
                    )
                  : null
              ),
              vistaPrevia()
            )
          : null
      ),
      h("footer", { className: "informe-modal__pie" }, `Emitido por: ${informe?.autor || "Dirección General"}`)
    )
  );

  return createPortal(contenido, document.body);
}
