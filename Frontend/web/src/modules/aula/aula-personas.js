import React, { useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { formatoNota, nombreAlumno } from "./aula-datos.js";
import { Avatar, Chip, mensajeDeError } from "./aula-componentes.js";

export default function PersonasAula({ aula }) {
  const [alumnos, setAlumnos] = useState(null);
  const [error, setError] = useState(null);
  const [buscar, setBuscar] = useState("");
  const [soloRiesgo, setSoloRiesgo] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setAlumnos(await AulaService.personas(aula.id));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, [aula.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const visibles = useMemo(() => {
    const q = buscar.trim().toLowerCase();
    return (alumnos ?? []).filter((a) => (!soloRiesgo || a.enRiesgo) && (!q || `${a.apellido} ${a.nombre} ${a.dni ?? ""}`.toLowerCase().includes(q)));
  }, [alumnos, buscar, soloRiesgo]);
  const enRiesgo = (alumnos ?? []).filter((a) => a.enRiesgo).length;

  return h(
    "section",
    { className: "ap-hoja" },
    h(
      "header",
      { className: "ap-cab" },
      h("div", null, h("p", { className: "ap-ceja" }, `${aula.materia} · ${aula.curso}`), h("h1", null, "Personas"), h("p", { className: "ap-sub" }, "Los alumnos vienen de la nómina del curso: cuando Secretaría da de alta o mueve a alguien, el aula se actualiza sola.")),
      h("div", { className: "ap-fila ap-fila--chips" }, h(Chip, { tono: "celeste" }, `${aula.alumnos} alumnos`), enRiesgo ? h(Chip, { tono: "alerta" }, `${enRiesgo} en riesgo`) : null)
    ),
    h(
      "div",
      { className: "ap-entre ap-entre--sec" },
      h("input", { className: "ap-entrada ap-buscar", type: "search", placeholder: "Buscar por apellido, nombre o DNI", "aria-label": "Buscar alumno", value: buscar, onChange: (e) => setBuscar(e.target.value) }),
      h("label", { className: "ap-check" }, h("input", { type: "checkbox", checked: soloRiesgo, onChange: (e) => setSoloRiesgo(e.target.checked) }), "Solo en riesgo")
    ),
    error ? h(ErrorState, { mensaje: error, onRetry: cargar }) : !alumnos ? h(LoadingState, null) : h(
      "div",
      { className: "ap-tabla-envoltura" },
      h(
        "table",
        { className: "ap-tabla" },
        h("thead", null, h("tr", null, ["Alumno", "DNI", "Entregas", "Sin entregar", "Promedio", "Valoración", ""].map((t, i) => h("th", { key: i, scope: "col" }, t)))),
        h(
          "tbody",
          null,
          visibles.length
            ? visibles.map((a) =>
                h(
                  "tr",
                  { key: a.id, className: a.enRiesgo ? "is-riesgo" : "" },
                  h("th", { scope: "row" }, h("span", { className: "ap-fila" }, h(Avatar, { texto: `${a.nombre} ${a.apellido}`, tono: "celeste", chico: true }), nombreAlumno(a))),
                  h("td", { className: "ap-mut" }, a.dni ?? "—"),
                  h("td", null, `${a.entregas} de ${a.actividades}`),
                  h("td", null, a.sinEntregar ? h(Chip, { tono: "alerta" }, a.sinEntregar) : "0"),
                  h("td", null, h("span", { className: "ap-promedio" }, formatoNota(a.promedio))),
                  h("td", null, a.valoracion ? h(Chip, { tono: a.valoracion === "TEA" ? "ok" : "aviso" }, a.valoracion) : h("span", { className: "ap-mut" }, "Sin notas")),
                  h("td", null, a.enRiesgo ? h(Chip, { tono: "alerta" }, "En riesgo") : null)
                )
              )
            : h("tr", null, h("td", { colSpan: 7, className: "ap-mut ap-td-vacio" }, alumnos.length ? "Nadie coincide con la búsqueda." : "El curso no tiene alumnos activos."))
        )
      )
    ),
    h("p", { className: "ap-nota" }, "«En riesgo»: promedio menor a 6 o dos o más trabajos sin entregar.")
  );
}
