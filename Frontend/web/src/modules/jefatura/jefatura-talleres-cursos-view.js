import { useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { ETIQUETA_DIA } from "./talleres-cronograma.js";
import { anillosDelAnio, semanaDelAnio, talleresDelAnio } from "./jefatura-talleres-cursos.js";

/* Sector del Resumen de Jefatura: los talleres de cada curso del año elegido.
   Arriba, un anillo por curso con sus sesiones semanales por taller; abajo, la
   semana de talleres (que taller tiene cada curso, dia por dia). */

const ANIOS_DE = { basico: [1, 2, 3], superior: [4, 5, 6, 7] };

function turnoEtiqueta(turno) {
  return turno ? turno.charAt(0).toUpperCase() + turno.slice(1) : null;
}

function Anillo({ partes, total }) {
  const radio = 15.9;
  const circunferencia = 2 * Math.PI * radio;
  const separacion = partes.length > 1 ? 1.2 : 0;
  let acumulado = 0;
  return h(
    "svg",
    { className: "jf-tc-anillo", viewBox: "0 0 42 42", role: "img", "aria-label": partes.map((p) => `${p.corto}: ${p.sesiones}`).join(", ") },
    h("circle", { cx: 21, cy: 21, r: radio, fill: "none", stroke: "#f1f5f9", strokeWidth: 5.5 }),
    partes.map((parte) => {
      const largo = total ? Math.max(0.1, (parte.sesiones / total) * circunferencia - separacion) : 0;
      const arco = h("circle", {
        key: parte.taller,
        cx: 21,
        cy: 21,
        r: radio,
        fill: "none",
        stroke: parte.color,
        strokeWidth: 5.5,
        strokeLinecap: partes.length > 1 ? "round" : "butt",
        strokeDasharray: `${largo} ${circunferencia - largo}`,
        strokeDashoffset: -acumulado,
        transform: "rotate(-90 21 21)"
      });
      acumulado += total ? (parte.sesiones / total) * circunferencia : 0;
      return arco;
    }),
    h("text", { x: 21, y: 21.5, textAnchor: "middle", fontSize: 9, fontWeight: 800, fill: "#0f172a" }, total),
    h("text", { x: 21, y: 27, textAnchor: "middle", fontSize: 3.2, fill: "#64748b" }, "sesiones/sem")
  );
}

function CabeceraCurso({ curso, onAbrirCurso }) {
  return h(
    "button",
    { type: "button", className: "jf-tc-curso", onClick: () => onAbrirCurso?.(curso.clave), title: `Abrir la división de talleres de ${curso.etiqueta}` },
    h("strong", null, curso.etiqueta),
    h("small", null, [curso.categoriaEtiqueta, turnoEtiqueta(curso.turno)].filter(Boolean).join(" · "))
  );
}

export default function TalleresCursosSector({ divisiones, onAbrirCurso }) {
  const [ciclo, setCiclo] = useState("superior");
  const [anio, setAnio] = useState(4);
  /* La semana de talleres es larga: arranca plegada y se despliega a pedido. */
  const [semanaAbierta, setSemanaAbierta] = useState(false);

  const talleres = useMemo(() => talleresDelAnio(anio), [anio]);
  const anillos = useMemo(() => anillosDelAnio(anio, divisiones), [anio, divisiones]);
  const semana = useMemo(() => semanaDelAnio(anio, divisiones), [anio, divisiones]);

  function elegirCiclo(valor) {
    setCiclo(valor);
    setAnio(ANIOS_DE[valor][0]);
  }

  const leyenda = h(
    "div",
    { className: "jf-tc-leyenda" },
    talleres.map((item) => h("span", { key: item.taller, title: item.taller }, h("i", { style: { background: item.color } }), item.corto))
  );

  return h(
    "section",
    { className: "jf-tc", "aria-label": "Talleres de cada curso" },
    h(
      "header",
      { className: "jf-tc__cabecera" },
      h("div", null, h("span", { className: "jf-tc__ceja" }, "Talleres y cursos"), h("h2", { className: "jf-tc__titulo" }, `Talleres de cada curso · ${anio}° año`)),
      h(
        "div",
        { className: "jf-tc__filtros" },
        h(
          "div",
          { className: "jf-tc__segmento", role: "group", "aria-label": "Ciclo" },
          [["basico", "Ciclo Básico"], ["superior", "Ciclo Superior"]].map(([valor, texto]) =>
            h("button", { key: valor, type: "button", className: ciclo === valor ? "is-activo" : "", "aria-pressed": ciclo === valor, onClick: () => elegirCiclo(valor) }, texto)
          )
        ),
        h(
          "div",
          { className: "jf-tc__anios", role: "group", "aria-label": "Año" },
          ANIOS_DE[ciclo].map((valor) =>
            h("button", { key: valor, type: "button", className: `jf-tc__anio ${anio === valor ? "is-activo" : ""}`, "aria-pressed": anio === valor, onClick: () => setAnio(valor) }, `${valor}°`)
          )
        )
      )
    ),

    anillos.cursos.length === 0 || talleres.length === 0
      ? h("p", { className: "jf-tc__vacio" }, "Este año no tiene talleres en el cronograma.")
      : h(
        "div",
        { className: "jf-tc__contenido" },
        h("div", { className: "jf-tc__fila-leyenda" }, leyenda, anillos.faltantes > 0 ? h("span", { className: "jf-tc__badge" }, `${anillos.faltantes} ${anillos.faltantes === 1 ? "grupo sin cargar" : "grupos sin cargar"} en el cronograma`) : null),

        /* A: anillos por curso */
        h(
          "div",
          { className: "jf-tc-anillos" },
          anillos.cursos.map((curso) =>
            h(
              "article",
              { key: curso.clave, className: `jf-tc-tarjeta jf-tc-tarjeta--${curso.categoria}` },
              h(
                "div",
                { className: "jf-tc-tarjeta__cabecera" },
                h(CabeceraCurso, { curso, onAbrirCurso }),
                h("span", { className: "jf-tc-tarjeta__grupos" }, curso.grupos.join(" · "))
              ),
              curso.total === 0
                ? h("p", { className: "jf-tc__vacio" }, "Sin talleres en el cronograma.")
                : h(
                  "div",
                  { className: "jf-tc-tarjeta__cuerpo" },
                  h(Anillo, { partes: curso.talleres, total: curso.total }),
                  h(
                    "ul",
                    { className: "jf-tc-tarjeta__lista" },
                    curso.talleres.map((item) =>
                      h(
                        "li",
                        { key: item.taller, title: item.taller },
                        h("i", { style: { background: item.color } }),
                        h("span", null, item.corto),
                        h("strong", null, item.sesiones),
                        item.faltan.length ? h("em", null, `Falta ${item.faltan.join(", ")}`) : null
                      )
                    )
                  )
                )
            )
          )
        ),

        /* B: semana de talleres */
        h(
          "article",
          { className: `jf-tc-semana${semanaAbierta ? " jf-tc-semana--abierta" : ""}` },
          h(
            "button",
            {
              type: "button",
              className: "jf-tc-semana__cabecera",
              "aria-expanded": semanaAbierta,
              "aria-controls": "jf-tc-semana-contenido",
              onClick: () => setSemanaAbierta((abierta) => !abierta)
            },
            h(
              "span",
              { className: "jf-tc-semana__titulos" },
              h("h3", null, "Semana de talleres"),
              h("span", { className: "jf-tc__sub" }, "Qué taller tiene cada curso, día por día, con el grupo y el horario.")
            ),
            h(
              "span",
              { className: "jf-tc-semana__resumen" },
              `${semana.cursos.reduce((total, curso) => total + curso.dias.reduce((suma, dia) => suma + dia.bloques.length, 0), 0)} clases`
            ),
            h(
              "span",
              { className: "jf-tc-semana__accion" },
              semanaAbierta ? "Ocultar" : "Ver semana",
              h(
                "svg",
                { className: "jf-tc-semana__chevron", width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
                h("polyline", { points: "6 9 12 15 18 9" })
              )
            )
          ),
          semanaAbierta && h(
            "div",
            { className: "jf-tc-semana__wrap", id: "jf-tc-semana-contenido" },
            h(
              "table",
              { className: "jf-tc-semana__tabla" },
              h("thead", null, h("tr", null, h("th", { scope: "col" }, "Curso"), semana.cursos[0]?.dias.map((dia) => h("th", { key: dia.dia, scope: "col" }, ETIQUETA_DIA[dia.dia] ?? dia.dia)))),
              h(
                "tbody",
                null,
                semana.cursos.map((curso) =>
                  h(
                    "tr",
                    { key: curso.clave },
                    h("th", { scope: "row", className: `jf-tc-semana__curso jf-tc-semana__curso--${curso.categoria}` }, h(CabeceraCurso, { curso, onAbrirCurso })),
                    curso.dias.map((dia) =>
                      h(
                        "td",
                        { key: dia.dia },
                        dia.bloques.map((bloque, indice) =>
                          h(
                            "div",
                            { key: `${bloque.grupo}-${indice}`, className: "jf-tc-bloque", style: { "--color": bloque.color }, title: `${bloque.taller} · grupo ${bloque.grupo} · ${bloque.horario}${bloque.aula ? ` · ${bloque.aula}` : ""}` },
                            h("strong", null, bloque.corto),
                            h("span", null, `${bloque.grupo} · ${bloque.horario}`)
                          )
                        )
                      )
                    )
                  )
                )
              )
            )
          )
        )
      )
  );
}
