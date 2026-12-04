import React, { useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { useUsuarioActual } from "../../estado/index.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { codigoMateria, fechaCorta } from "./aula-datos.js";
import { Aviso, Boton, Campo, Chip, Icono, Panel, mensajeDeError } from "./aula-componentes.js";
import { TarjetaDrive } from "./aula-drive.js";
import { BloqueHoy } from "./aula-hoy.js";

/* Aula Prece (piloto) · Mis aulas: una por cada catedra que asigno Direccion,
   mas las aulas de prueba que crea el docente para conocer la herramienta. */

function saludo(ahora = new Date()) {
  const hora = (ahora.getUTCHours() + 21) % 24;
  return hora < 13 ? "Buen día" : hora < 20 ? "Buenas tardes" : "Buenas noches";
}

function TarjetaAula({ aula }) {
  const href = `#/aula/${encodeURIComponent(aula.id)}`;
  const etiqueta = aula.tipo === "taller" ? `${codigoMateria(aula.materia)} · TALLER` : codigoMateria(aula.materia);
  const sub = [aula.orientacion, aula.turno ? aula.turno[0].toUpperCase() + aula.turno.slice(1) : null].filter(Boolean).join(" · ") || (aula.dePrueba ? "Aula de prueba" : "");
  return h(
    "a",
    { className: "ap-tarjeta", href, "aria-label": `Abrir ${aula.materia} ${aula.curso}` },
    h(
      "div",
      { className: "ap-tarjeta__lado" },
      h("span", { className: "ap-cod" }, etiqueta),
      h("strong", { className: "ap-tarjeta__curso" }, aula.grupoTaller ?? aula.curso),
      h("span", { className: "ap-tarjeta__sub" }, sub)
    ),
    h(
      "div",
      { className: "ap-tarjeta__cuerpo" },
      h("div", { className: "ap-entre" }, h("h3", null, aula.materia), aula.dePrueba ? h(Chip, { tono: "celeste" }, "Prueba") : null),
      h("div", { className: "ap-entre ap-mut" }, h("span", null, "Alumnos"), h("b", null, aula.alumnos)),
      h("div", { className: "ap-entre ap-mut" }, h("span", null, "Próximo"), h("b", null, aula.proximo ? `${aula.proximo.titulo} · ${fechaCorta(aula.proximo.venceEn, { conHora: false })}` : "Sin pendientes")),
      h(
        "div",
        { className: "ap-fila ap-fila--chips" },
        aula.paraCorregir ? h(Chip, { tono: "alerta" }, `${aula.paraCorregir} para corregir`) : h(Chip, { tono: "ok" }, "Nada para corregir"),
        aula.trabajosAbiertos ? h(Chip, { tono: "indigo" }, aula.trabajosAbiertos === 1 ? "1 trabajo abierto" : `${aula.trabajosAbiertos} trabajos abiertos`) : null,
        aula.evaluaciones ? h(Chip, { tono: "violeta" }, aula.evaluaciones === 1 ? "1 evaluación" : `${aula.evaluaciones} evaluaciones`) : null
      )
    )
  );
}

function PanelAulaDePrueba({ cursos, onCerrar, onCreada }) {
  const [datos, setDatos] = useState({ curso: cursos[0] ? `${cursos[0].anio}-${cursos[0].division}` : "", materia: "" });
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const cambiar = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }));

  const crear = async (evento) => {
    evento?.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const [anio, division] = datos.curso.split("-");
      const aula = await AulaService.crearAulaDePrueba({ anio: Number(anio), division, materia: datos.materia });
      onCreada(aula);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return h(
    Panel,
    {
      titulo: "Crear aula de prueba",
      ceja: "Aula Prece",
      onCerrar,
      pie: [
        h(Boton, { key: "c", onClick: onCerrar }, "Cancelar"),
        h(Boton, { key: "o", tono: "primario", onClick: crear, disabled: enviando || !datos.curso || !datos.materia.trim() }, enviando ? "Creando…" : "Crear aula")
      ]
    },
    h(
      "form",
      { className: "ap-form", onSubmit: crear },
      h("p", { className: "ap-mut" }, "Toma los alumnos reales del curso que elijas. Lo que cargues acá no pasa a la planilla oficial."),
      cursos.length
        ? h(Campo, { etiqueta: "Curso", ayuda: "Solo los cursos que tenés asignados." }, h("select", { className: "ap-entrada", value: datos.curso, onChange: cambiar("curso") }, cursos.map((c) => h("option", { key: `${c.anio}-${c.division}`, value: `${c.anio}-${c.division}` }, c.curso))))
        : h(Aviso, null, "No tenés cursos asignados todavía. Pedile a Dirección que te asigne una cátedra."),
      h(Campo, { etiqueta: "Materia" }, h("input", { className: "ap-entrada", value: datos.materia, onChange: cambiar("materia"), maxLength: 120 })),
      h(Aviso, null, error)
    )
  );
}

export default function MisAulasView() {
  const usuario = useUsuarioActual();
  const [aulas, setAulas] = useState(null);
  const [cursos, setCursos] = useState([]);
  const [error, setError] = useState(null);
  const [filtro, setFiltro] = useState("todas");
  const [creando, setCreando] = useState(false);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const cuerpo = await AulaService.misAulas();
      setAulas(cuerpo?.data ?? []);
      setCursos(cuerpo?.cursosParaPrueba ?? []);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  /* Si Direccion asigna una materia mientras esta abierta la pantalla, el aula aparece sola:
     se vuelve a consultar al volver a la pestaña y cada minuto, sin mostrar errores ni parpadeos. */
  useEffect(() => {
    const refrescar = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const cuerpo = await AulaService.misAulas();
        setAulas(cuerpo?.data ?? []);
        setCursos(cuerpo?.cursosParaPrueba ?? []);
      } catch {
        /* sin conexion: queda lo que ya se veia */
      }
    };
    const cada = window.setInterval(refrescar, 60000);
    document.addEventListener("visibilitychange", refrescar);
    return () => {
      window.clearInterval(cada);
      document.removeEventListener("visibilitychange", refrescar);
    };
  }, []);

  const visibles = useMemo(() => (aulas ?? []).filter((a) => filtro === "todas" || (filtro === "taller" ? a.tipo === "taller" : a.tipo !== "taller")), [aulas, filtro]);
  const totales = useMemo(() => (aulas ?? []).reduce((t, a) => ({
    corregir: t.corregir + (a.paraCorregir ?? 0),
    trabajos: t.trabajos + (a.trabajosAbiertos ?? 0),
    evaluaciones: t.evaluaciones + (a.evaluaciones ?? 0),
    publicaciones: t.publicaciones + (a.publicaciones ?? 0)
  }), { corregir: 0, trabajos: 0, evaluaciones: 0, publicaciones: 0 }), [aulas]);
  const proximos = useMemo(() => (aulas ?? []).filter((a) => a.proximo?.venceEn).sort((a, b) => a.proximo.venceEn.localeCompare(b.proximo.venceEn)).slice(0, 6), [aulas]);

  if (error) return h("div", { className: "ap-pagina" }, h(ErrorState, { mensaje: error, onRetry: cargar }));
  if (!aulas) return h("div", { className: "ap-pagina" }, h(LoadingState, { mensaje: "Abriendo tus aulas…" }));

  const nombre = String(usuario?.nombre ?? "").split(" ")[0] || "";
  const cuenta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const talleres = aulas.filter((a) => a.tipo === "taller").length;

  return h(
    "div",
    { className: "ap-pagina ap-pagina--inicio" },
    h(
      "section",
      { className: "ap-hoja" },
      h(
        "header",
        { className: "ap-cab" },
        h(
          "div",
          null,
          h("p", { className: "ap-ceja" }, "Aula Prece · Ciclo lectivo 2026 · En prueba"),
          h("h1", null, `${saludo()}${nombre ? ", " : ""}`, nombre ? h("span", { className: "ap-subrayado" }, nombre) : null),
          h("p", { className: "ap-sub" }, aulas.length ? `Tenés ${cuenta(aulas.length, "aula", "aulas")}, una por cada cátedra que te asignó Dirección. Los alumnos ya están adentro.` : "Todavía no tenés aulas. Se crean solas con cada cátedra que te asigna Dirección.")
        ),
        h(Boton, { tono: "primario", icono: "mas", onClick: () => setCreando(true) }, "Crear aula de prueba")
      ),
      h(
        "div",
        { className: "ap-stats" },
        [
          ["calificaciones", "alerta", totales.corregir, "entregas para corregir"],
          ["trabajos", "aviso", totales.trabajos, "trabajos abiertos"],
          ["evaluaciones", "violeta", totales.evaluaciones, "evaluaciones"],
          ["muro", "ok", totales.publicaciones, "publicaciones en los muros"]
        ].map(([icono, tono, valor, texto]) => h("div", { key: texto, className: "ap-stat" }, h("span", { className: `ap-stat__ico ap-stat__ico--${tono}` }, h(Icono, { nombre: icono })), h("div", null, h("strong", null, valor), h("span", null, texto))))
      ),
      h(
        "div",
        { className: "ap-entre ap-entre--sec" },
        h("h2", null, "Mis aulas"),
        h(
          "div",
          { className: "ap-seg", role: "tablist" },
          [["todas", `Todas ${aulas.length}`], ["aula", `Aula ${aulas.length - talleres}`], ["taller", `Taller ${talleres}`]].map(([id, texto]) =>
            h("button", { key: id, type: "button", role: "tab", "aria-selected": filtro === id, className: filtro === id ? "is-on" : "", onClick: () => setFiltro(id) }, texto)
          )
        )
      ),
      h(
        "div",
        { className: "ap-grilla" },
        visibles.map((aula) => h(TarjetaAula, { key: aula.id, aula })),
        h("div", { className: "ap-tarjeta ap-tarjeta--vacia" }, h("strong", null, "Las aulas se crean solas"), h("span", null, "Cuando Dirección te asigna una cátedra, aparece acá con todos sus alumnos."))
      )
    ),
    h(
      "aside",
      { className: "ap-hoja ap-agenda" },
      h("div", { className: "ap-entre" }, h("h2", null, "Próximos vencimientos"), h(Chip, { tono: "celeste" }, "Diciembre")),
      proximos.length
        ? proximos.map((a) => h("a", { key: a.id, className: "ap-agenda__item", href: `#/aula/${encodeURIComponent(a.id)}/trabajos` }, h("div", { className: "ap-agenda__hora" }, h("b", null, fechaCorta(a.proximo.venceEn, { conHora: false })), h("span", null, a.curso)), h("div", null, h("b", null, a.proximo.titulo), h("span", null, a.materia))))
        : h("p", { className: "ap-mut" }, "No hay trabajos con fecha de entrega."),
      h(BloqueHoy, { vencimientos: proximos.map((a) => ({ id: a.id, titulo: a.proximo.titulo, venceEn: a.proximo.venceEn, materia: a.materia, curso: a.curso })) }),
      h(TarjetaDrive),
      h("p", { className: "ap-nota" }, "Estás usando Aula Prece en prueba. Las notas del aula no pasan a la planilla oficial.")
    ),
    creando ? h(PanelAulaDePrueba, { cursos, onCerrar: () => setCreando(false), onCreada: (aula) => { setCreando(false); window.location.hash = `#/aula/${encodeURIComponent(aula.id)}`; } }) : null
  );
}
