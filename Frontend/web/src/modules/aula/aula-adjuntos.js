import React, { useEffect, useRef, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { AulaService } from "./aula-service.js";
import { ACEPTA_ARCHIVOS, MAX_ARCHIVOS, claseArchivo, extensionDe, medidasReducidas, problemaDeArchivo, tamanoLegible } from "./aula-datos.js";
import { mensajeDeError } from "./aula-componentes.js";

/* Adjuntos de Aula Prece: se suben de a uno apenas se eligen (con el clip, el campo
   o arrastrandolos) y el padre recibe la lista con sus ids para publicar.
   Las fotos se achican en el navegador (1600 px, JPG 80%) antes de subirlas. */

const leerComoDataUrl = (blob) =>
  new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result);
    lector.onerror = () => rechazar(new Error("No se pudo leer el archivo."));
    lector.readAsDataURL(blob);
  });

async function achicarFoto(archivo) {
  if (!["jpg", "jpeg", "png"].includes(extensionDe(archivo.name)) || typeof createImageBitmap !== "function") return archivo;
  try {
    const imagen = await createImageBitmap(archivo);
    const { ancho, alto } = medidasReducidas(imagen.width, imagen.height);
    const lienzo = document.createElement("canvas");
    lienzo.width = ancho;
    lienzo.height = alto;
    const ctx = lienzo.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(imagen, 0, 0, ancho, alto);
    const blob = await new Promise((resolver) => lienzo.toBlob(resolver, "image/jpeg", 0.8));
    if (!blob || blob.size >= archivo.size) return archivo;
    const nombre = archivo.name.replace(/\.(png|jpe?g)$/i, ".jpg");
    return new File([blob], nombre, { type: "image/jpeg" });
  } catch {
    return archivo;
  }
}

function IconoArchivo({ nombre }) {
  const { etiqueta, tono } = claseArchivo(nombre);
  return h("i", { className: `ap-arch__ico ap-arch__ico--${tono}`, "aria-hidden": "true" }, etiqueta);
}

/* Campo de adjuntos para el formulario. `archivos`: [{ clave, nombre, tamano, estado, id?, error? }]. */
export function CampoAdjuntos({ aulaId, archivos, setArchivos }) {
  const entrada = useRef(null);
  const [encima, setEncima] = useState(false);
  const [aviso, setAviso] = useState(null);

  const actualizar = (clave, cambios) => setArchivos((lista) => lista.map((a) => (a.clave === clave ? { ...a, ...cambios } : a)));

  const subir = async (archivoOriginal) => {
    const clave = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setArchivos((lista) => [...lista, { clave, nombre: archivoOriginal.name, tamano: archivoOriginal.size, estado: "subiendo" }]);
    try {
      const archivo = await achicarFoto(archivoOriginal);
      const problema = problemaDeArchivo(archivo.name, archivo.size);
      if (problema) {
        actualizar(clave, { estado: "error", error: problema, nombre: archivo.name, tamano: archivo.size });
        return;
      }
      const dataUrl = await leerComoDataUrl(archivo);
      const subido = await AulaService.subirArchivo(aulaId, { nombre: archivo.name, tipo: archivo.type, dataUrl });
      actualizar(clave, { estado: "listo", id: subido.id, nombre: subido.nombre, tamano: subido.tamano });
    } catch (err) {
      actualizar(clave, { estado: "error", error: mensajeDeError(err) });
    }
  };

  const elegir = (lista) => {
    setAviso(null);
    const nuevos = [...lista];
    const lugar = MAX_ARCHIVOS - archivos.filter((a) => a.estado !== "error").length;
    if (nuevos.length > lugar) setAviso(`Podés adjuntar hasta ${MAX_ARCHIVOS} archivos por publicación.`);
    nuevos.slice(0, Math.max(0, lugar)).forEach(subir);
  };

  const quitar = (archivo) => {
    setArchivos((lista) => lista.filter((a) => a.clave !== archivo.clave));
    if (archivo.id) AulaService.borrarArchivo(aulaId, archivo.id).catch(() => {});
  };

  return h(
    "div",
    { className: "ap-adj" },
    archivos.length
      ? h(
          "ul",
          { className: "ap-adj__lista" },
          archivos.map((a) =>
            h(
              "li",
              { key: a.clave, className: `ap-arch${a.estado === "error" ? " ap-arch--error" : ""}` },
              h(IconoArchivo, { nombre: a.nombre }),
              h(
                "div",
                { className: "ap-arch__datos" },
                h("b", null, a.nombre),
                a.estado === "subiendo"
                  ? h("span", { className: "ap-arch__estado" }, "Subiendo…", h("span", { className: "ap-arch__barra", "aria-hidden": "true" }, h("i", null)))
                  : a.estado === "error"
                    ? h("span", { className: "ap-arch__error", role: "alert" }, a.error)
                    : h("small", null, tamanoLegible(a.tamano))
              ),
              h("button", { type: "button", className: "ap-icono-btn", onClick: () => quitar(a), "aria-label": `Quitar ${a.nombre}`, title: "Quitar" }, "✕")
            )
          )
        )
      : null,
    h(
      "div",
      {
        className: `ap-adj__zona${encima ? " is-encima" : ""}`,
        onDragOver: (e) => {
          e.preventDefault();
          setEncima(true);
        },
        onDragLeave: () => setEncima(false),
        onDrop: (e) => {
          e.preventDefault();
          setEncima(false);
          elegir(e.dataTransfer.files);
        }
      },
      h("input", {
        ref: entrada,
        type: "file",
        multiple: true,
        accept: ACEPTA_ARCHIVOS,
        className: "ap-adj__input",
        id: `ap-adj-${aulaId}`,
        onChange: (e) => {
          elegir(e.target.files);
          e.target.value = "";
        }
      }),
      h(
        "label",
        { htmlFor: `ap-adj-${aulaId}`, className: "ap-adj__elegir" },
        h("svg", { viewBox: "0 0 24 24", width: 18, height: 18, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, h("path", { d: "M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7" })),
        "Elegir archivos"
      ),
      h("span", { className: "ap-adj__ayuda" }, "o arrastralos acá · PDF, Word, Excel, PowerPoint, JPG, PNG o ZIP · ", h("b", null, "hasta 5 MB cada uno"), ` · máximo ${MAX_ARCHIVOS} · se guardan en tu Google Drive`)
    ),
    aviso ? h("p", { className: "ap-campo__error", role: "alert" }, aviso) : null
  );
}

async function descargar(aulaId, archivo, setError) {
  /* Los adjuntos viven en el Drive del docente: se abren con su enlace. */
  if (archivo.enlace) {
    window.open(archivo.enlace, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    const datos = await AulaService.descargarArchivo(aulaId, archivo.id);
    const respuesta = await fetch(datos.dataUrl);
    const url = URL.createObjectURL(await respuesta.blob());
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = datos.nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (err) {
    setError(mensajeDeError(err));
  }
}

/* Vista previa de una foto: se pide recien cuando se muestra. */
function Miniatura({ aulaId, archivo, onDescargar }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let vigente = true;
    AulaService.descargarArchivo(aulaId, archivo.id).then((d) => vigente && setSrc(d.dataUrl)).catch(() => {});
    return () => {
      vigente = false;
    };
  }, [aulaId, archivo.id]);
  return h(
    "button",
    { type: "button", className: "ap-mini", onClick: onDescargar, title: `Descargar ${archivo.nombre}` },
    src ? h("img", { src, alt: archivo.nombre }) : h("span", { className: "ap-mini__cargando" }),
    h("span", { className: "ap-mini__pie" }, archivo.nombre)
  );
}

/* Adjuntos ya publicados, con su boton de descarga. */
export function ListaArchivos({ aulaId, archivos = [] }) {
  const [error, setError] = useState(null);
  if (!archivos.length) return null;
  const esFotoGuardada = (a) => a.tipo?.startsWith("image/") && !a.enlace;
  const fotos = archivos.filter(esFotoGuardada);
  const otros = archivos.filter((a) => !esFotoGuardada(a));
  return h(
    "div",
    { className: "ap-adjuntos" },
    otros.map((a) =>
      h(
        "div",
        { key: a.id, className: "ap-arch" },
        h(IconoArchivo, { nombre: a.nombre }),
        h("div", { className: "ap-arch__datos" }, h("b", null, a.nombre), h("small", null, tamanoLegible(a.tamano))),
        h("button", { type: "button", className: "ap-arch__bajar", onClick: () => descargar(aulaId, a, setError) }, a.enlace ? "Abrir" : "Descargar")
      )
    ),
    fotos.map((a) => h(Miniatura, { key: a.id, aulaId, archivo: a, onDescargar: () => descargar(aulaId, a, setError) })),
    error ? h("p", { className: "ap-campo__error", role: "alert" }, error) : null
  );
}
