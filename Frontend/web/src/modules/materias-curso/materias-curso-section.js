import React, { useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { CustomSelect } from "../../components/common/custom-select.js";
import { CURSOS_ESCUELA, divisionesDeAnio, buscarCursoEscuela, esMateriaDeTaller } from "../../utils/cursos-escuela.js";
import { MateriasCursoService } from "./materias-curso-service.js";

/* ABM de materias por curso. Todo se lee y se guarda en la API; en produccion
   vive en la tabla relacional dbo.materias_curso de SQL Server (nada en el
   navegador). La insignia de arriba muestra donde esta guardado. */

const ANIOS = [...new Set(CURSOS_ESCUELA.map((curso) => curso.anio))];
const OPCIONES_TIPO = [
  { value: "aula", label: "Aula" },
  { value: "taller", label: "Taller" }
];

function textoAlmacenamiento(estado) {
  if (!estado) return "Consultando dónde se guarda…";
  if (estado.motor === "sqlserver") return `Guardado en SQL Server · ${estado.tabla} · ${estado.total} materias en ${estado.cursos} ${estado.cursos === 1 ? "curso" : "cursos"}`;
  return `Modo de prueba (sin SQL Server) · ${estado.total} materias`;
}

export function MateriasCursoSection({ onMostrarToast = () => {}, puedeEditar = true }) {
  const [anio, setAnio] = useState("1");
  const [division, setDivision] = useState("1");
  const [materias, setMaterias] = useState([]);
  const [estado, setEstado] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [nueva, setNueva] = useState({ materia: "", tipo: "", horasSemanales: "" });
  const [edicion, setEdicion] = useState(null);

  const curso = buscarCursoEscuela(anio, division);
  const divisiones = useMemo(() => divisionesDeAnio(anio), [anio]);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const respuesta = await MateriasCursoService.listar({ curso: anio, division });
      setMaterias(respuesta?.data ?? []);
      setEstado(respuesta?.almacenamiento ?? null);
    } catch (error) {
      onMostrarToast(error.message || "No se pudieron leer las materias del curso.", "error");
      setMaterias([]);
    } finally {
      setCargando(false);
    }
  }, [anio, division, onMostrarToast]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  function cambiarAnio(valor) {
    setAnio(valor);
    setDivision(divisionesDeAnio(valor)[0]?.division ?? "1");
    setEdicion(null);
  }

  async function ejecutar(accion, mensaje) {
    setGuardando(true);
    try {
      const resultado = await accion();
      if (mensaje) onMostrarToast(typeof mensaje === "function" ? mensaje(resultado) : mensaje, "success");
      await recargar();
      return true;
    } catch (error) {
      const campos = error?.campos;
      const detalle = Array.isArray(campos) ? campos[0]?.message ?? campos[0]?.mensaje : campos && typeof campos === "object" ? Object.values(campos)[0] : null;
      onMostrarToast(detalle || error.message || "No se pudo guardar.", "error");
      return false;
    } finally {
      setGuardando(false);
    }
  }

  async function agregar(evento) {
    evento.preventDefault();
    const materia = nueva.materia.trim();
    if (!materia) return;
    const ok = await ejecutar(
      () => MateriasCursoService.crear({ curso: Number(anio), division, materia, tipo: nueva.tipo || undefined, horasSemanales: nueva.horasSemanales === "" ? null : Number(nueva.horasSemanales) }),
      `${materia} agregada a ${anio}° ${division}.`
    );
    if (ok) setNueva({ materia: "", tipo: "", horasSemanales: "" });
  }

  async function guardarEdicion() {
    if (!edicion) return;
    const ok = await ejecutar(
      () => MateriasCursoService.actualizar(edicion.id, { materia: edicion.materia.trim(), tipo: edicion.tipo, horasSemanales: edicion.horasSemanales === "" ? null : Number(edicion.horasSemanales) }),
      "Cambios guardados."
    );
    if (ok) setEdicion(null);
  }

  function eliminar(item) {
    if (!window.confirm(`¿Quitar ${item.materia} de ${anio}° ${division}? Queda el historial en la base.`)) return;
    ejecutar(() => MateriasCursoService.eliminar(item.id), `${item.materia} quitada de ${anio}° ${division}.`);
  }

  function cargarPlan(todos) {
    const alcance = todos ? {} : { curso: Number(anio), division };
    ejecutar(
      () => MateriasCursoService.cargarPlan(alcance),
      (r) => `Plan cargado: ${r?.creadas ?? 0} materias nuevas${r?.existentes ? `, ${r.existentes} ya estaban` : ""}.`
    );
  }

  const tipoSugerido = nueva.materia.trim() ? (esMateriaDeTaller(anio, nueva.materia) ? "taller" : "aula") : null;

  return h(
    "div",
    { className: "materias-curso" },
    h(
      "div",
      { className: "materias-curso__barra" },
      h(
        "div",
        { className: "materias-curso__filtros" },
        h(
          "div",
          { className: "materias-curso__campo" },
          h("span", null, "Año"),
          h(CustomSelect, { ariaLabel: "Año", value: anio, onChange: cambiarAnio, options: ANIOS.map((valor) => ({ value: String(valor), label: `${valor}° año` })) })
        ),
        h(
          "div",
          { className: "materias-curso__campo" },
          h("span", null, "División"),
          h(CustomSelect, {
            ariaLabel: "División",
            value: division,
            onChange: (valor) => { setDivision(valor); setEdicion(null); },
            options: divisiones.map((item) => ({ value: item.division, label: `${item.anio}° ${item.division} · ${item.turno}` }))
          })
        )
      ),
      h(
        "span",
        { className: `materias-curso__almacen materias-curso__almacen--${estado?.motor ?? "consultando"}`, title: "Dónde quedan guardadas estas materias" },
        textoAlmacenamiento(estado)
      )
    ),
    h(
      "div",
      { className: "materias-curso__cabecera" },
      h(
        "div",
        null,
        h("h3", null, `Materias de ${anio}° ${division}`),
        h("p", null, curso?.tecnicatura ? `${curso.tecnicatura} · turno ${curso.turno}` : `Ciclo Básico · turno ${curso?.turno ?? "-"}`)
      ),
      puedeEditar
        ? h(
            "div",
            { className: "materias-curso__acciones" },
            h("button", { type: "button", className: "materias-curso__btn", disabled: guardando, onClick: () => cargarPlan(false) }, "Cargar plan de este curso"),
            h("button", { type: "button", className: "materias-curso__btn materias-curso__btn--sec", disabled: guardando, onClick: () => cargarPlan(true) }, "Cargar plan en todos los cursos")
          )
        : null
    ),
    puedeEditar
      ? h(
          "form",
          { className: "materias-curso__alta", onSubmit: agregar },
          h(
            "label",
            { className: "materias-curso__campo materias-curso__campo--ancho" },
            h("span", null, "Materia"),
            h("input", { type: "text", value: nueva.materia, maxLength: 120, placeholder: "Ej.: Robótica", onChange: (e) => setNueva({ ...nueva, materia: e.target.value }) })
          ),
          h(
            "div",
            { className: "materias-curso__campo" },
            h("span", null, "Tipo"),
            h(CustomSelect, {
              ariaLabel: "Tipo de materia",
              value: nueva.tipo,
              onChange: (valor) => setNueva({ ...nueva, tipo: valor }),
              options: [{ value: "", label: tipoSugerido ? `Automático (${tipoSugerido})` : "Automático" }, ...OPCIONES_TIPO]
            })
          ),
          h(
            "label",
            { className: "materias-curso__campo materias-curso__campo--corto" },
            h("span", null, "Horas sem."),
            h("input", { type: "number", min: 0, max: 40, value: nueva.horasSemanales, onChange: (e) => setNueva({ ...nueva, horasSemanales: e.target.value }) })
          ),
          h("button", { type: "submit", className: "materias-curso__btn", disabled: guardando || !nueva.materia.trim() }, "Agregar materia")
        )
      : null,
    h(
      "div",
      { className: "materias-curso__tabla-wrap" },
      h(
        "table",
        { className: "asignaciones-table materias-curso__tabla" },
        h("thead", null, h("tr", null, h("th", null, "#"), h("th", null, "Materia"), h("th", null, "Tipo"), h("th", null, "Área"), h("th", null, "Horas"), puedeEditar ? h("th", { style: { textAlign: "right" } }, "Acciones") : null)),
        h(
          "tbody",
          null,
          cargando
            ? h("tr", null, h("td", { colSpan: 6, className: "materias-curso__vacio" }, "Leyendo la base de datos…"))
            : materias.length === 0
              ? h("tr", null, h("td", { colSpan: 6, className: "materias-curso__vacio" }, "Este curso todavía no tiene materias cargadas. Usá “Cargar plan de este curso” o agregalas a mano."))
              : materias.map((item, indice) => {
                  const editando = edicion?.id === item.id;
                  return h(
                    "tr",
                    { key: item.id },
                    h("td", { className: "materias-curso__num" }, indice + 1),
                    h(
                      "td",
                      null,
                      editando
                        ? h("input", { className: "materias-curso__input", value: edicion.materia, maxLength: 120, onChange: (e) => setEdicion({ ...edicion, materia: e.target.value }) })
                        : h("strong", null, item.materia)
                    ),
                    h(
                      "td",
                      null,
                      editando
                        ? h(CustomSelect, { value: edicion.tipo, onChange: (valor) => setEdicion({ ...edicion, tipo: valor }), options: OPCIONES_TIPO })
                        : h("span", { className: `materias-curso__tipo materias-curso__tipo--${item.tipo}` }, item.tipo === "taller" ? "Taller" : "Aula")
                    ),
                    h("td", { className: "materias-curso__area" }, item.area ?? "—"),
                    h(
                      "td",
                      null,
                      editando
                        ? h("input", { className: "materias-curso__input materias-curso__input--corto", type: "number", min: 0, max: 40, value: edicion.horasSemanales ?? "", onChange: (e) => setEdicion({ ...edicion, horasSemanales: e.target.value }) })
                        : item.horasSemanales ?? "—"
                    ),
                    puedeEditar
                      ? h(
                          "td",
                          { className: "materias-curso__fila-acciones" },
                          editando
                            ? [
                                h("button", { key: "g", type: "button", className: "materias-curso__link", disabled: guardando, onClick: guardarEdicion }, "Guardar"),
                                h("button", { key: "c", type: "button", className: "materias-curso__link materias-curso__link--gris", onClick: () => setEdicion(null) }, "Cancelar")
                              ]
                            : [
                                h("button", { key: "e", type: "button", className: "materias-curso__link", onClick: () => setEdicion({ id: item.id, materia: item.materia, tipo: item.tipo, horasSemanales: item.horasSemanales ?? "" }) }, "Editar"),
                                h("button", { key: "b", type: "button", className: "materias-curso__link materias-curso__link--rojo", disabled: guardando, onClick: () => eliminar(item) }, "Quitar")
                              ]
                        )
                      : null
                  );
                })
        )
      )
    )
  );
}

export default MateriasCursoSection;
