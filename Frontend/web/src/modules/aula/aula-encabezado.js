import React, { useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { AulaService } from "./aula-service.js";
import { diasParaFecha, textoPlazo } from "./aula-datos.js";
import { Aviso, Boton, Campo, Chip, Icono, Panel, mensajeDeError } from "./aula-componentes.js";
import { IconoAula, ICONOS_AULA } from "./aula-iconos.js";
import { PORTADAS_AULA, MAX_IMAGEN_CARACTERES } from "../../../../../Shared/src/aula-encabezado.mjs";

/* Encabezado del aula: portada, icono, nombre y datos que el docente decide mostrar.
   Los ids de icono y portada son los de Shared/src/aula-encabezado.mjs. */

export const PORTADAS = PORTADAS_AULA;

const MOSTRAR = [
  ["docente", "Nombre del docente"],
  ["curso", "Curso y turno"],
  ["companeros", "Cantidad de compañeros"],
  ["vencimiento", "Próximo vencimiento"]
];

const POR_DEFECTO = { icono: "libro", portada: "prece", portadaImagen: null, iconoImagen: null, nombre: "", frase: "", mostrar: { docente: true, curso: true, companeros: true, vencimiento: false } };

export const encabezadoDe = (aula) => ({ ...POR_DEFECTO, nombre: aula.materia, ...(aula.encabezado ?? {}), mostrar: { ...POR_DEFECTO.mostrar, ...(aula.encabezado?.mostrar ?? {}) } });

/* Proximo trabajo abierto con fecha de cierre. */
function proximoVencimiento(trabajos) {
  const abiertos = (trabajos ?? []).filter((t) => t.estado === "publicado" && t.venceEn && diasParaFecha(t.venceEn) >= 0);
  abiertos.sort((a, b) => String(a.venceEn).localeCompare(String(b.venceEn)));
  return abiertos[0] ?? null;
}

export function Encabezado({ aula, encabezado, trabajos, grande = false }) {
  const { icono, portada, portadaImagen, iconoImagen, nombre, frase, mostrar } = encabezado;
  const turno = aula.turno ? aula.turno[0].toUpperCase() + aula.turno.slice(1) : "";
  const proximo = mostrar.vencimiento ? proximoVencimiento(trabajos) : null;
  const datos = [
    mostrar.docente && aula.docente ? ["docente", aula.docente] : null,
    mostrar.curso ? ["curso", [aula.curso, turno].filter(Boolean).join(" · ")] : null,
    mostrar.companeros ? ["companeros", `${aula.alumnos} compañeros`] : null,
    mostrar.vencimiento ? ["vencimiento", proximo ? `${proximo.titulo}: ${textoPlazo(diasParaFecha(proximo.venceEn))}` : "Sin vencimientos próximos"] : null
  ].filter(Boolean);
  return h(
    "div",
    { className: `ap-portada ap-portada--${portada}${portadaImagen ? " ap-portada--imagen" : ""}${grande ? " ap-portada--grande" : ""}`, style: portadaImagen ? { backgroundImage: `url("${portadaImagen}")` } : undefined },
    h("span", { className: "ap-portada__icono" }, iconoImagen ? h("img", { src: iconoImagen, alt: "" }) : h(IconoAula, { id: icono, tamano: grande ? 48 : 34 })),
    h(
      "div",
      { className: "ap-portada__texto" },
      h("h1", null, nombre),
      frase ? h("p", { className: "ap-portada__frase" }, frase) : null,
      datos.length ? h("ul", { className: "ap-portada__datos" }, datos.map(([clave, texto]) => h("li", { key: clave }, texto))) : null
    )
  );
}

/* Achica una imagen en el navegador hasta que entre en el limite del servidor: devuelve un data URL. */
export async function achicarImagen(archivo, { maxLado, formato }) {
  if (!/^image\/(png|jpeg|webp)$/.test(archivo.type)) throw new Error("Elegí una imagen PNG, JPG o WebP.");
  const url = URL.createObjectURL(archivo);
  try {
    const imagen = await new Promise((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => mal(new Error("No pudimos leer esa imagen. Probá con otra."));
      i.src = url;
    });
    for (let lado = maxLado; lado >= 160; lado = Math.round(lado * 0.8)) {
      const escala = Math.min(1, lado / Math.max(imagen.naturalWidth, imagen.naturalHeight));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.max(1, Math.round(imagen.naturalWidth * escala));
      lienzo.height = Math.max(1, Math.round(imagen.naturalHeight * escala));
      lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      for (const calidad of [0.85, 0.7, 0.55]) {
        const resultado = lienzo.toDataURL(formato, calidad);
        if (resultado.startsWith(`data:${formato}`) && resultado.length <= MAX_IMAGEN_CARACTERES) return resultado;
      }
    }
    throw new Error("La imagen es demasiado pesada. Probá con otra más simple.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* Panel lateral para personalizar el encabezado, con vista previa en vivo. */
export function PanelEncabezado({ aula, encabezado, trabajos, onCerrar, onGuardado }) {
  const [datos, setDatos] = useState(encabezado);
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const poner = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const subir = (campo, opciones) => async (evento) => {
    const archivo = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) return;
    setError(null);
    try {
      poner(campo, await achicarImagen(archivo, opciones));
    } catch (err) {
      setError(err.message);
    }
  };
  const iconos = useMemo(() => ICONOS_AULA.filter((i) => i.nombre.toLowerCase().includes(busqueda.trim().toLowerCase())), [busqueda]);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const cambios = { icono: datos.icono, portada: datos.portada, nombre: datos.nombre, frase: datos.frase, mostrar: datos.mostrar };
      if (datos.portadaImagen !== encabezado.portadaImagen) cambios.portadaImagen = datos.portadaImagen;
      if (datos.iconoImagen !== encabezado.iconoImagen) cambios.iconoImagen = datos.iconoImagen;
      await AulaService.editarEncabezado(aula.id, cambios);
      onGuardado();
    } catch (err) {
      setError(mensajeDeError(err));
      setGuardando(false);
    }
  };

  return h(
    Panel,
    {
      titulo: "Personalizar encabezado",
      ceja: aula.materia,
      onCerrar,
      pie: h(React.Fragment, null, h(Boton, { onClick: onCerrar }, "Cancelar"), h(Boton, { tono: "primario", onClick: guardar, disabled: guardando || !datos.nombre.trim() }, guardando ? "Guardando…" : "Guardar encabezado"))
    },
    h(Encabezado, { aula, encabezado: datos, trabajos }),
    h(Aviso, null, error),
    h(
      Campo,
      { etiqueta: "Portada" },
      h(
        "div",
        { className: "ap-fila ap-subida" },
        h("label", { className: "ap-btn ap-btn--chico" }, h(Icono, { nombre: "subir" }), "Subir portada propia", h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true, onChange: subir("portadaImagen", { maxLado: 1400, formato: "image/jpeg" }) })),
        datos.portadaImagen ? h(Boton, { chico: true, onClick: () => poner("portadaImagen", null) }, "Quitar imagen") : h("span", { className: "ap-mut" }, "JPG, PNG o WebP: se achica sola.")
      ),
      h("div", { className: "ap-portadas", role: "radiogroup", "aria-label": "Portada" }, PORTADAS.map((p) => h("button", { key: p.id, type: "button", role: "radio", "aria-checked": !datos.portadaImagen && datos.portada === p.id, "aria-label": p.nombre, title: p.nombre, className: `ap-portadas__op ap-portada--${p.id}${!datos.portadaImagen && datos.portada === p.id ? " is-on" : ""}`, onClick: () => setDatos((d) => ({ ...d, portada: p.id, portadaImagen: null })) }, h("span", null, p.nombre))))
    ),
    h(
      Campo,
      { etiqueta: "Ícono" },
      h(
        "div",
        { className: "ap-fila ap-subida" },
        h("label", { className: "ap-btn ap-btn--chico" }, h(Icono, { nombre: "subir" }), "Subir ícono propio", h("input", { type: "file", accept: "image/png,image/jpeg,image/webp", hidden: true, onChange: subir("iconoImagen", { maxLado: 256, formato: "image/png" }) })),
        datos.iconoImagen ? [h("img", { key: "v", className: "ap-subida__mini", src: datos.iconoImagen, alt: "Tu ícono" }), h(Boton, { key: "q", chico: true, onClick: () => poner("iconoImagen", null) }, "Quitar imagen")] : null
      ),
      h("input", { className: "ap-entrada", type: "search", placeholder: "Buscar ícono (arte, ciencia, música…)", "aria-label": "Buscar ícono", value: busqueda, onChange: (e) => setBusqueda(e.target.value) }),
      h(
        "div",
        { className: "ap-iconos", role: "radiogroup", "aria-label": "Ícono del aula" },
        iconos.map((i) => h("button", { key: i.id, type: "button", role: "radio", "aria-checked": !datos.iconoImagen && datos.icono === i.id, title: i.nombre, "aria-label": i.nombre, className: !datos.iconoImagen && datos.icono === i.id ? "is-on" : "", onClick: () => setDatos((d) => ({ ...d, icono: i.id, iconoImagen: null })) }, h(IconoAula, { id: i.id, tamano: 22 }))),
        iconos.length ? null : h("span", { className: "ap-mut" }, "No hay íconos con ese nombre.")
      )
    ),
    h(Campo, { etiqueta: "Nombre de la materia" }, h("input", { className: "ap-entrada", value: datos.nombre, maxLength: 120, onChange: (e) => poner("nombre", e.target.value) })),
    h(Campo, { etiqueta: "Frase (opcional)", ayuda: `${datos.frase.length}/160` }, h("input", { className: "ap-entrada", value: datos.frase, maxLength: 160, placeholder: "Una línea que los reciba en el aula", onChange: (e) => poner("frase", e.target.value) })),
    h(
      Campo,
      { etiqueta: "Qué ven los alumnos en el encabezado" },
      h("div", { className: "ap-interruptores" }, MOSTRAR.map(([clave, texto]) => h("label", { key: clave, className: "ap-check" }, h("input", { type: "checkbox", checked: Boolean(datos.mostrar[clave]), onChange: (e) => setDatos((d) => ({ ...d, mostrar: { ...d.mostrar, [clave]: e.target.checked } })) }), texto)))
    )
  );
}

/* Hook: carga los trabajos solo si el encabezado muestra el proximo vencimiento. */
export function useTrabajosParaEncabezado(aulaId, activo) {
  const [trabajos, setTrabajos] = useState([]);
  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    AulaService.trabajos(aulaId).then((t) => vivo && setTrabajos(t)).catch(() => {});
    return () => {
      vivo = false;
    };
  }, [aulaId, activo]);
  return trabajos;
}
