import { useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { Confirmacion } from "../../components/ui/index.js";
import { PaseAnioService } from "./pase-anio-service.js";
import {
  CURSO_FINAL,
  cicloQueTermina,
  cursosPorAnio,
  destinoSugerido,
  destinosPara,
  etiquetaCurso,
  tecnicaturasDestino,
  textoResultado,
  tieneTecnicatura
} from "./pase-anio-datos.js";

/* Pase de año (Secretaría): se elige un curso, los alumnos que pasan (todos por
   defecto; los que repiten se destildan) y la división del año siguiente. Desde
   3.° se elige también la tecnicatura. Los alumnos de 7.° pasan a Egresados. */

function Paso({ numero, titulo, ayuda, children }) {
  return h("section", { className: "pase-paso" },
    h("header", { className: "pase-paso__cabecera" },
      h("span", { className: "pase-paso__numero", "aria-hidden": "true" }, numero),
      h("div", null, h("h2", null, titulo), ayuda ? h("p", null, ayuda) : null)),
    children);
}

function nombreTecnicatura(tecnicatura) {
  return tecnicatura ? tecnicatura.replace("Técnico en ", "") : "";
}

export default function PaseAnioView() {
  const cicloInicial = cicloQueTermina();
  const [anio, setAnio] = useState(cicloInicial);
  const [origen, setOrigen] = useState(null);
  const [alumnos, setAlumnos] = useState([]);
  const [elegidos, setElegidos] = useState(new Set());
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const [tecnicatura, setTecnicatura] = useState(null);
  const [destino, setDestino] = useState(null);
  const [confirmar, setConfirmar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState(null);

  const esEgreso = origen?.anio === CURSO_FINAL;
  const conTecnicatura = origen ? tieneTecnicatura(origen.anio) : false;
  const opcionesDestino = useMemo(() => {
    if (!origen || esEgreso) return [];
    return destinosPara(origen.anio).filter((curso) => !conTecnicatura || !tecnicatura || curso.tecnicatura === tecnicatura);
  }, [origen, esEgreso, conTecnicatura, tecnicatura]);

  const cargarAlumnos = useCallback(async (curso) => {
    setCargando(true);
    setError(null);
    try {
      const lista = await PaseAnioService.alumnosDelCurso(curso.anio, curso.division);
      const filas = Array.isArray(lista) ? lista : [];
      setAlumnos(filas);
      setElegidos(new Set(filas.map((alumno) => alumno.id)));
    } catch (fallo) {
      setAlumnos([]);
      setElegidos(new Set());
      setError(fallo?.mensaje || fallo?.message || "No se pudieron cargar los alumnos del curso.");
    } finally {
      setCargando(false);
    }
  }, []);

  function elegirOrigen(curso) {
    setOrigen(curso);
    setResultado(null);
    const sugerido = destinoSugerido(curso.anio, curso.division, curso.tecnicatura);
    setTecnicatura(sugerido?.tecnicatura ?? null);
    setDestino(sugerido);
    cargarAlumnos(curso);
  }

  function elegirTecnicatura(valor) {
    setTecnicatura(valor);
    const sugerido = destinoSugerido(origen.anio, origen.division, valor);
    setDestino(sugerido);
  }

  function alternarAlumno(id) {
    setElegidos((actual) => {
      const nuevo = new Set(actual);
      if (nuevo.has(id)) nuevo.delete(id); else nuevo.add(id);
      return nuevo;
    });
  }

  const todos = alumnos.length > 0 && elegidos.size === alumnos.length;
  function alternarTodos() {
    setElegidos(todos ? new Set() : new Set(alumnos.map((alumno) => alumno.id)));
  }

  async function pasar() {
    setEnviando(true);
    setError(null);
    try {
      const datos = await PaseAnioService.pasarDeAnio({
        anio,
        curso: origen.anio,
        division: origen.division,
        divisionDestino: esEgreso ? undefined : destino?.division,
        alumnoIds: [...elegidos]
      });
      setResultado(datos);
      setConfirmar(false);
      await cargarAlumnos(origen);
    } catch (fallo) {
      setConfirmar(false);
      setError(fallo?.mensaje || fallo?.message || "No se pudo hacer el pase de año.");
    } finally {
      setEnviando(false);
    }
  }

  useEffect(() => {
    if (!resultado) return undefined;
    const espera = setTimeout(() => document.querySelector(".pase-resultado")?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
    return () => clearTimeout(espera);
  }, [resultado]);

  const cantidad = elegidos.size;
  const listo = origen && cantidad > 0 && (esEgreso || destino);
  const textoBoton = !origen
    ? "Elegí un curso"
    : esEgreso
      ? `Pasar ${cantidad} ${cantidad === 1 ? "alumno" : "alumnos"} a Egresados`
      : `Pasar ${cantidad} ${cantidad === 1 ? "alumno" : "alumnos"} a ${destino ? etiquetaCurso(destino.anio, destino.division) : "…"}`;
  const fallidos = resultado?.movimientos?.filter((movimiento) => !movimiento.exito) ?? [];

  return h("section", { className: "secretaria-dashboard pase-anio" },
    h("header", { className: "pase-cabecera" },
      h("div", null,
        h("p", { className: "secretaria-eyebrow" }, "Secretaría · Fin del ciclo lectivo"),
        h("h1", { className: "secretaria-title" }, "Pase de año"),
        h("p", { className: "pase-cabecera__texto" }, "Pasá un curso completo o solo algunos alumnos al año siguiente. Los que no tildes se quedan en su curso actual.")),
      h("div", { className: "pase-cabecera__acciones" },
        h("label", { className: "pase-ciclo" },
          h("span", null, "Ciclo que termina"),
          h("select", { value: anio, onChange: (evento) => setAnio(Number(evento.target.value)) },
            [cicloInicial, cicloInicial - 1].map((valor) => h("option", { key: valor, value: valor }, valor)))),
        h("a", { className: "pase-boton pase-boton--claro", href: "#/secretaria/egresados" }, "Ver Egresados →"))),

    error ? h("div", { className: "pase-aviso pase-aviso--error", role: "alert" }, error) : null,
    resultado ? h("div", { className: `pase-aviso pase-resultado ${resultado.exitosos > 0 ? "pase-aviso--ok" : "pase-aviso--error"}`, role: "status" },
      h("strong", null, resultado.exitosos > 0 ? "✓ Pase registrado. " : "No se pasó ningún alumno. "), textoResultado(resultado),
      fallidos.length ? h("ul", null, fallidos.map((item) => h("li", { key: item.alumnoId }, `${item.alumno ?? item.alumnoId}: ${item.error?.message ?? "no se pudo pasar"}`))) : null,
      resultado.tipo === "egreso" && resultado.exitosos > 0 ? h("a", { href: "#/secretaria/egresados" }, " Ver la lista de Egresados") : null) : null,

    h(Paso, { numero: 1, titulo: "Curso actual", ayuda: "Elegí el curso del que salen los alumnos." },
      h("div", { className: "pase-cursos" },
        cursosPorAnio().map(({ anio: anioCurso, cursos }) => h("div", { className: "pase-cursos__fila", key: anioCurso },
          h("span", { className: "pase-cursos__anio" }, `${anioCurso}° año`),
          h("div", { className: "pase-cursos__chips" },
            cursos.map((curso) => h("button", {
              key: curso.clave,
              type: "button",
              className: `pase-chip ${origen?.clave === curso.clave ? "is-activo" : ""}`,
              "aria-pressed": origen?.clave === curso.clave,
              title: curso.tecnicatura ?? `Turno ${curso.turno}`,
              onClick: () => elegirOrigen(curso)
            }, etiquetaCurso(curso.anio, curso.division))))))) ),

    origen ? h(Paso, { numero: 2, titulo: `Alumnos de ${etiquetaCurso(origen.anio, origen.division)}`, ayuda: "Destildá a los que repiten o no pasan." },
      cargando
        ? h("p", { className: "pase-vacio" }, "Cargando alumnos…")
        : alumnos.length === 0
          ? h("p", { className: "pase-vacio" }, "Este curso no tiene alumnos activos.")
          : h("div", { className: "pase-alumnos" },
            h("label", { className: "pase-alumnos__todos" },
              h("input", { type: "checkbox", checked: todos, onChange: alternarTodos }),
              h("span", null, todos ? "Todos seleccionados" : "Seleccionar todos"),
              h("span", { className: "pase-alumnos__contador" }, `${cantidad} de ${alumnos.length}`)),
            h("ul", null, alumnos.map((alumno) => h("li", { key: alumno.id },
              h("label", { className: elegidos.has(alumno.id) ? "is-elegido" : "" },
                h("input", { type: "checkbox", checked: elegidos.has(alumno.id), onChange: () => alternarAlumno(alumno.id) }),
                h("span", { className: "pase-alumnos__nombre" }, `${alumno.apellido}, ${alumno.nombre}`),
                h("span", { className: "pase-alumnos__dni" }, alumno.dni ? `DNI ${alumno.dni}` : ""))))))) : null,

    origen ? h(Paso, {
      numero: 3,
      titulo: esEgreso ? "Egreso" : "Curso de destino",
      ayuda: esEgreso ? null : conTecnicatura ? `Elegí la tecnicatura y el curso de ${origen.anio + 1}° año.` : `Elegí la división de ${origen.anio + 1}° año.`
    },
      esEgreso
        ? h("div", { className: "pase-egreso" },
          h("strong", null, "🎓 Los alumnos de 7° no pasan a otro curso."),
          h("p", null, "Quedan registrados en la lista de Egresados de Secretaría, con una copia completa de sus datos. Dejan de figurar como alumnos activos, pero no se borra nada."))
        : h("div", { className: "pase-destino" },
          conTecnicatura ? h("div", { className: "pase-tecnicaturas", role: "group", "aria-label": "Tecnicatura" },
            tecnicaturasDestino(origen.anio).map((valor) => h("button", {
              key: valor,
              type: "button",
              className: `pase-tecnicatura ${tecnicatura === valor ? "is-activo" : ""}`,
              "aria-pressed": tecnicatura === valor,
              onClick: () => elegirTecnicatura(valor)
            }, h("small", null, "Tecnicatura"), nombreTecnicatura(valor)))) : null,
          h("div", { className: "pase-cursos__chips" },
            opcionesDestino.map((curso) => h("button", {
              key: curso.clave,
              type: "button",
              className: `pase-chip pase-chip--destino ${destino?.clave === curso.clave ? "is-activo" : ""}`,
              "aria-pressed": destino?.clave === curso.clave,
              onClick: () => setDestino(curso)
            }, etiquetaCurso(curso.anio, curso.division), h("small", null, `Turno ${curso.turno}`)))),
          origen.tecnicatura && tecnicatura && origen.tecnicatura !== tecnicatura
            ? h("p", { className: "pase-nota" }, `Atención: cambia de tecnicatura (${nombreTecnicatura(origen.tecnicatura)} → ${nombreTecnicatura(tecnicatura)}).`)
            : null)) : null,

    origen ? h("div", { className: "pase-pie" },
      h("p", null,
        h("strong", null, etiquetaCurso(origen.anio, origen.division)),
        " → ",
        h("strong", null, esEgreso ? "Egresados" : destino ? `${etiquetaCurso(destino.anio, destino.division)}${destino.tecnicatura ? ` · ${nombreTecnicatura(destino.tecnicatura)}` : ""}` : "elegí el destino"),
        ` · Ciclo ${anio}`),
      h("button", { type: "button", className: "pase-boton", disabled: !listo || enviando, onClick: () => setConfirmar(true) }, textoBoton)) : null,

    h(Confirmacion, {
      abierto: confirmar,
      titulo: esEgreso ? "Pasar a Egresados" : "Confirmar pase de año",
      mensaje: origen ? (esEgreso
        ? `Vas a pasar ${cantidad} ${cantidad === 1 ? "alumno" : "alumnos"} de ${etiquetaCurso(origen.anio, origen.division)} a Egresados.`
        : `Vas a pasar ${cantidad} ${cantidad === 1 ? "alumno" : "alumnos"} de ${etiquetaCurso(origen.anio, origen.division)} a ${destino ? etiquetaCurso(destino.anio, destino.division) : ""}${destino?.tecnicatura ? ` (${destino.tecnicatura})` : ""}.`) : "",
      detalle: esEgreso
        ? "Dejan de figurar como alumnos activos. Sus datos quedan guardados en Egresados."
        : "Se borra el grupo de taller del año que termina: Jefatura arma los del año nuevo. Las notas y asistencias del ciclo quedan guardadas.",
      textoConfirmar: esEgreso ? "Pasar a Egresados" : "Pasar de año",
      variante: "primario",
      cargando: enviando,
      onConfirmar: pasar,
      onCancelar: () => setConfirmar(false)
    }));
}

