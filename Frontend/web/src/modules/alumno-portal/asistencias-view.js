/* Mis Asistencias: totales, planilla mes a mes (dia por dia) y detalle por fecha. Solo lectura. */

import { useState } from "react";
import { h, Cargando, Encabezado, ErrorCarga, Icono, Indicador, SelectorCiclo, Tarjeta, Vacio, fechaCorta, useDatos } from "./componentes.js";
import { obtenerAsistencias } from "./portal-api.js";

const FILTROS = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "ausente", etiqueta: "Ausentes" },
  { valor: "ausente_parcial", etiqueta: "Parciales" },
  { valor: "tarde", etiqueta: "Tardes" }
];

const TONO_JUSTIFICACION = { justificada: "ok", no_justificada: "peligro", pendiente: "pendiente" };

/* Codigos de la planilla oficial del preceptor. */
const CODIGOS = [
  { codigo: "P", etiqueta: "Presente" },
  { codigo: "A", etiqueta: "Ausente" },
  { codigo: "J", etiqueta: "Ausente justificado" },
  { codigo: "T", etiqueta: "Llegada tarde" },
  { codigo: "AT", etiqueta: "Ausente en taller (media falta)" }
];
const DIAS_SEMANA = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/* Un mes de la planilla: una celda por dia, con el codigo que cargo Preceptoria. */
function MesPlanilla({ mes }) {
  const [anio, numeroMes] = mes.mes.split("-").map(Number);
  const diasDelMes = new Date(anio, numeroMes, 0).getDate();
  const porDia = new Map(mes.dias.map((dia) => [dia.dia, dia.codigo]));
  const primerDia = new Date(anio, numeroMes - 1, 1).getDay();
  const celdas = [
    ...Array.from({ length: primerDia }, (_, i) => h("span", { key: `v${i}`, className: "pa-cal__dia pa-cal__dia--vacio", "aria-hidden": "true" })),
    ...Array.from({ length: diasDelMes }, (_, i) => {
      const dia = i + 1;
      const codigo = porDia.get(dia);
      const semana = new Date(anio, numeroMes - 1, dia).getDay();
      const finDeSemana = semana === 0 || semana === 6;
      const nombre = CODIGOS.find((item) => item.codigo === codigo)?.etiqueta;
      return h(
        "span",
        {
          key: dia,
          className: `pa-cal__dia ${codigo ? `pa-cal__dia--${codigo.toLowerCase()}` : ""} ${finDeSemana ? "pa-cal__dia--finde" : ""}`,
          title: nombre ? `${dia}: ${nombre}` : `${dia}: sin registro`
        },
        h("small", null, dia),
        h("strong", null, codigo ?? "")
      );
    })
  ];

  return h(
    "div",
    { className: "pa-cal" },
    h("div", { className: "pa-cal__resumen" },
      CODIGOS.map((item) => h("span", { key: item.codigo, className: `pa-cal__total pa-cal__total--${item.codigo.toLowerCase()}` },
        h("strong", null, mes.resumen?.[item.codigo] ?? 0), " ", item.etiqueta))),
    h("div", { className: "pa-cal__semana", "aria-hidden": "true" }, DIAS_SEMANA.map((dia) => h("span", { key: dia }, dia))),
    h("div", { className: "pa-cal__grilla" }, celdas),
    mes.conPlanilla
      ? null
      : h("p", { className: "pa-nota" }, "Este mes todavía no tiene planilla oficial: se muestran solo las inasistencias y tardes cargadas.")
  );
}
const MOTIVOS = { salud: "Salud", personal: "Personal", institucional: "Institucional", otra: "Otro" };

export default function AsistenciasAlumnoView() {
  const [anio, setAnio] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [mesElegido, setMesElegido] = useState(null);
  const { cargando, error, datos, recargar } = useDatos(() => obtenerAsistencias(anio), [anio]);

  if (cargando && !datos) return h(Cargando);
  if (error) return h(ErrorCarga, { error, onReintentar: recargar });

  const { totales, detalle, cicloLectivo, aniosDisponibles, cursoDivision, reglaComputo } = datos;
  const calendario = datos.calendario ?? [];
  const filas = filtro === "todos" ? detalle : detalle.filter((item) => item.tipo === filtro);
  const mesVisible = calendario.find((item) => item.mes === mesElegido) ?? calendario[0] ?? null;

  return h(
    "div",
    { className: "pa-pagina" },
    h(
      Encabezado,
      { titulo: "Mis Asistencias", descripcion: `${cursoDivision ?? ""} · Ciclo lectivo ${cicloLectivo}` },
      h(SelectorCiclo, { anios: aniosDisponibles, valor: cicloLectivo, onCambiar: setAnio }),
      h("button", { type: "button", className: "pa-boton pa-boton--primario", onClick: () => window.print() }, h(Icono, { nombre: "impresora", tamano: 18 }), "Imprimir")
    ),
    h(
      "div",
      { className: "pa-indicadores pa-indicadores--seis" },
      h(Indicador, { icono: "calendario", etiqueta: "Ausentes", valor: totales.ausentes, detalle: "Jornadas completas", tono: totales.ausentes ? "alerta" : "neutro" }),
      h(Indicador, { icono: "tilde", etiqueta: "Justificadas", valor: totales.ausentesJustificados, detalle: totales.ausentesPendientes ? `${totales.ausentesPendientes} pendiente(s)` : "De los ausentes", tono: "ok" }),
      h(Indicador, { icono: "alerta", etiqueta: "Injustificadas", valor: totales.ausentesInjustificados, detalle: "De los ausentes", tono: totales.ausentesInjustificados ? "peligro" : "neutro" }),
      h(Indicador, { icono: "reloj", etiqueta: "Llegadas tarde", valor: totales.llegadasTarde, detalle: "No suman como ausentes", tono: "neutro" }),
      h(Indicador, { icono: "calendario", etiqueta: "Medias faltas", valor: totales.ausentesParciales, detalle: "Ausente en taller (AT) o retiro", tono: "neutro" }),
      h(Indicador, { icono: "usuario", etiqueta: "Presentes", valor: totales.presentesDisponible ? totales.presentes : "—", detalle: totales.presentesDisponible ? "Días con P en la planilla" : "Todavía sin planilla oficial", tono: totales.presentesDisponible ? "ok" : "neutro" })
    ),
    h(
      Tarjeta,
      {
        titulo: "Mes a mes",
        acciones: calendario.length > 1
          ? h(
            "div",
            { className: "pa-filtros", role: "group", "aria-label": "Elegir mes" },
            calendario.map((item) =>
              h("button", {
                key: item.mes,
                type: "button",
                className: `pa-chip ${mesVisible?.mes === item.mes ? "pa-chip--activo" : ""}`,
                "aria-pressed": mesVisible?.mes === item.mes,
                onClick: () => setMesElegido(item.mes)
              }, item.etiqueta)
            )
          )
          : mesVisible ? h("span", { className: "pa-cal__mes" }, mesVisible.etiqueta) : null
      },
      mesVisible
        ? h(MesPlanilla, { mes: mesVisible })
        : h(Vacio, { titulo: "Todavía no hay asistencia cargada en este ciclo." })
    ),
    h(
      Tarjeta,
      {
        titulo: "Detalle por fecha",
        acciones: h(
          "div",
          { className: "pa-filtros", role: "group", "aria-label": "Filtrar por tipo" },
          FILTROS.map((item) =>
            h(
              "button",
              {
                key: item.valor,
                type: "button",
                className: `pa-chip ${filtro === item.valor ? "pa-chip--activo" : ""}`,
                "aria-pressed": filtro === item.valor,
                onClick: () => setFiltro(item.valor)
              },
              item.etiqueta
            )
          )
        )
      },
      filas.length === 0
        ? h(Vacio, { titulo: detalle.length ? "No hay registros de este tipo." : "No tenés inasistencias registradas en este ciclo." })
        : h(
            "div",
            { className: "pa-tabla-envoltorio" },
            h(
              "table",
              { className: "pa-tabla" },
              h("thead", null, h("tr", null, h("th", { scope: "col" }, "Fecha"), h("th", { scope: "col" }, "Tipo"), h("th", { scope: "col" }, "Justificación"), h("th", { scope: "col" }, "Motivo"), h("th", { scope: "col" }, "Curso"))),
              h(
                "tbody",
                null,
                filas.map((item) =>
                  h(
                    "tr",
                    { key: `${item.fecha}-${item.tipo}` },
                    h("td", { "data-titulo": "Fecha" }, fechaCorta(item.fecha)),
                    h("td", { "data-titulo": "Tipo" }, item.tipoEtiqueta),
                    h("td", { "data-titulo": "Justificación" }, h("span", { className: `pa-badge pa-badge--${TONO_JUSTIFICACION[item.justificacion] ?? "neutro"}` }, item.justificacionEtiqueta)),
                    h("td", { "data-titulo": "Motivo" }, MOTIVOS[item.motivo] ?? item.motivo ?? "—"),
                    h("td", { "data-titulo": "Curso" }, item.curso ? `${item.curso}° ${item.division ?? ""}°` : "—")
                  )
                )
              )
            )
          ),
      h("p", { className: "pa-nota" }, reglaComputo, " Para justificar una inasistencia, presentá la documentación en Preceptoría.")
    )
  );
}
