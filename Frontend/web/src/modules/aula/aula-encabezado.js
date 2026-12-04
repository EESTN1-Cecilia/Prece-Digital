import React, { useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { AulaService } from "./aula-service.js";
import { diasParaFecha, textoPlazo } from "./aula-datos.js";
import { Aviso, Boton, Campo, Chip, Icono, Panel, mensajeDeError } from "./aula-componentes.js";
import { IconoAula, ICONOS_AULA } from "./aula-iconos.js";

/* Encabezado del aula: portada, icono, nombre y datos que el docente decide mostrar.
   Los ids de icono y portada son los de Shared/src/aula-encabezado.mjs. */

export const PORTADAS = [
  { id: "prece", nombre: "Prece" },
  { id: "celeste", nombre: "Celeste" },
  { id: "marino", nombre: "Marino" },
  { id: "ondas", nombre: "Ondas" },
  { id: "puntos", nombre: "Puntos" },
  { id: "aurora", nombre: "Aurora" }
];

const MOSTRAR = [
  ["docente", "Nombre del docente"],
  ["curso", "Curso y turno"],
  ["companeros", "Cantidad de compañeros"],
  ["vencimiento", "Próximo vencimiento"]
];

const POR_DEFECTO = { icono: "libro", portada: "prece", nombre: "", frase: "", mostrar: { docente: true, curso: true, companeros: true, vencimiento: false } };

export const encabezadoDe = (aula) => ({ ...POR_DEFECTO, nombre: aula.materia, ...(aula.encabezado ?? {}), mostrar: { ...POR_DEFECTO.mostrar, ...(aula.encabezado?.mostrar ?? {}) } });

/* Proximo trabajo abierto con fecha de cierre. */
function proximoVencimiento(trabajos) {
  const abiertos = (trabajos ?? []).filter((t) => t.estado === "publicado" && t.venceEn && diasParaFecha(t.venceEn) >= 0);
  abiertos.sort((a, b) => String(a.venceEn).localeCompare(String(b.venceEn)));
  return abiertos[0] ?? null;
}

export function Encabezado({ aula, encabezado, trabajos }) {
  const { icono, portada, nombre, frase, mostrar } = encabezado;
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
    { className: `ap-portada ap-portada--${portada}` },
    h("span", { className: "ap-portada__icono" }, h(IconoAula, { id: icono, tamano: 34 })),
    h(
      "div",
      { className: "ap-portada__texto" },
      h("h1", null, nombre),
      frase ? h("p", { className: "ap-portada__frase" }, frase) : null,
      datos.length ? h("ul", { className: "ap-portada__datos" }, datos.map(([clave, texto]) => h("li", { key: clave }, texto))) : null
    )
  );
}

/* Panel lateral para personalizar el encabezado, con vista previa en vivo. */
export function PanelEncabezado({ aula, encabezado, trabajos, onCerrar, onGuardado }) {
  const [datos, setDatos] = useState(encabezado);
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const poner = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const iconos = useMemo(() => ICONOS_AULA.filter((i) => i.nombre.toLowerCase().includes(busqueda.trim().toLowerCase())), [busqueda]);

  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      await AulaService.editarEncabezado(aula.id, { icono: datos.icono, portada: datos.portada, nombre: datos.nombre, frase: datos.frase, mostrar: datos.mostrar });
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
      h("div", { className: "ap-portadas", role: "radiogroup", "aria-label": "Portada" }, PORTADAS.map((p) => h("button", { key: p.id, type: "button", role: "radio", "aria-checked": datos.portada === p.id, "aria-label": p.nombre, title: p.nombre, className: `ap-portadas__op ap-portada--${p.id}${datos.portada === p.id ? " is-on" : ""}`, onClick: () => poner("portada", p.id) }, h("span", null, p.nombre))))
    ),
    h(
      Campo,
      { etiqueta: "Ícono" },
      h("input", { className: "ap-entrada", type: "search", placeholder: "Buscar ícono (arte, ciencia, música…)", "aria-label": "Buscar ícono", value: busqueda, onChange: (e) => setBusqueda(e.target.value) }),
      h(
        "div",
        { className: "ap-iconos", role: "radiogroup", "aria-label": "Ícono del aula" },
        iconos.map((i) => h("button", { key: i.id, type: "button", role: "radio", "aria-checked": datos.icono === i.id, title: i.nombre, "aria-label": i.nombre, className: datos.icono === i.id ? "is-on" : "", onClick: () => poner("icono", i.id) }, h(IconoAula, { id: i.id, tamano: 22 }))),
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
