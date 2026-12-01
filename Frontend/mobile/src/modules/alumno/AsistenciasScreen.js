/* Mis Asistencias: totales, planilla mes a mes (dia por dia) y detalle por fecha. Solo lectura. */

import React, { useState } from "react";
import { Text, View, StyleSheet } from "react-native";

import { obtenerAsistencias } from "../../services/alumno-api.js";
import { PORTAL } from "../../theme/tokens.js";
import { etiquetaMotivo, fechaCorta, filtrarAsistencias, tonoDeEstado } from "../../utils/alumno-reglas.js";
import { Cargando, Chips, Encabezado, ErrorCarga, Indicador, Insignia, Nota, Pantalla, SelectorCiclo, Tarjeta, Vacio, h, useDatos } from "./componentes.js";

const FILTROS = [
  { valor: "todos", etiqueta: "Todos" },
  { valor: "ausente", etiqueta: "Ausentes" },
  { valor: "ausente_parcial", etiqueta: "Parciales" },
  { valor: "tarde", etiqueta: "Tardes" }
];

/* Codigos de la planilla oficial del preceptor, con los mismos colores que la web. */
const CODIGOS = {
  P: { etiqueta: "Presente", fondo: "#ecfdf5", color: "#15803d", borde: "#bbf7d0" },
  A: { etiqueta: "Ausente", fondo: "#fef2f2", color: "#b91c1c", borde: "#fecaca" },
  J: { etiqueta: "Justificado", fondo: "#eff6ff", color: "#1d4ed8", borde: "#bfdbfe" },
  T: { etiqueta: "Tarde", fondo: "#fffbeb", color: "#b45309", borde: "#fde68a" },
  AT: { etiqueta: "Media falta", fondo: "#fff1f2", color: "#9f1239", borde: "#fecdd3" }
};
const DIAS_SEMANA = ["D", "L", "M", "M", "J", "V", "S"];

function MesPlanilla({ mes }) {
  const [anio, numeroMes] = mes.mes.split("-").map(Number);
  const diasDelMes = new Date(anio, numeroMes, 0).getDate();
  const porDia = new Map(mes.dias.map((dia) => [dia.dia, dia.codigo]));
  const primerDia = new Date(anio, numeroMes - 1, 1).getDay();
  const celdas = [];
  for (let i = 0; i < primerDia; i += 1) celdas.push(h(View, { key: `v${i}`, style: estilos.celda }));
  for (let dia = 1; dia <= diasDelMes; dia += 1) {
    const codigo = porDia.get(dia);
    const estilo = CODIGOS[codigo];
    const semana = new Date(anio, numeroMes - 1, dia).getDay();
    celdas.push(
      h(
        View,
        { key: dia, style: estilos.celda },
        h(
          View,
          {
            style: [estilos.dia, (semana === 0 || semana === 6) && !estilo ? estilos.finde : null, estilo ? { backgroundColor: estilo.fondo, borderColor: estilo.borde } : null],
            accessibilityLabel: `${dia}: ${estilo?.etiqueta ?? "sin registro"}`
          },
          h(Text, { style: estilos.numeroDia }, String(dia)),
          h(Text, { style: [estilos.codigo, estilo ? { color: estilo.color } : null, codigo === "AT" ? { fontSize: 11 } : null] }, codigo ?? "")
        )
      )
    );
  }

  return h(
    View,
    { style: { gap: 10 } },
    h(
      View,
      { style: estilos.resumen },
      Object.entries(CODIGOS).map(([codigo, estilo]) =>
        h(View, { key: codigo, style: [estilos.total, { backgroundColor: estilo.fondo, borderColor: estilo.borde }] },
          h(Text, { style: [estilos.totalTexto, { color: estilo.color }] }, `${mes.resumen?.[codigo] ?? 0} ${estilo.etiqueta}`)))
    ),
    h(View, { style: estilos.semana }, DIAS_SEMANA.map((dia, i) => h(View, { key: i, style: estilos.celda }, h(Text, { style: estilos.nombreDia }, dia)))),
    h(View, { style: estilos.semana }, celdas),
    mes.conPlanilla ? null : h(Nota, null, "Este mes todavía no tiene planilla oficial: se muestran solo las inasistencias y tardes cargadas.")
  );
}

export default function AsistenciasScreen() {
  const [anio, setAnio] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [mesElegido, setMesElegido] = useState(null);
  const { cargando, error, datos, recargar } = useDatos(() => obtenerAsistencias(anio), [anio]);

  if (cargando && !datos) return h(Cargando);
  if (error && !datos) return h(Pantalla, null, h(ErrorCarga, { error, onReintentar: recargar }));

  const { totales, detalle, cicloLectivo, aniosDisponibles, cursoDivision, reglaComputo } = datos;
  const filas = filtrarAsistencias(detalle, filtro);
  const calendario = datos.calendario ?? [];
  const mesVisible = calendario.find((item) => item.mes === mesElegido) ?? calendario[0] ?? null;

  return h(
    Pantalla,
    { refrescando: cargando, onRefrescar: recargar },
    h(Encabezado, { titulo: "Mis Asistencias", descripcion: `${cursoDivision ?? ""} · Ciclo lectivo ${cicloLectivo}` }),
    h(SelectorCiclo, { anios: aniosDisponibles, valor: cicloLectivo, onCambiar: setAnio }),
    error ? h(ErrorCarga, { error, onReintentar: recargar }) : null,
    h(
      View,
      { style: estilos.grilla },
      h(Indicador, { titulo: "Ausentes", icono: "calendario", valor: totales.ausentes, detalle: "Jornadas completas", tono: "neutro" }),
      h(Indicador, { titulo: "Justificadas", icono: "tilde", valor: totales.ausentesJustificados, detalle: totales.ausentesPendientes ? `${totales.ausentesPendientes} pendiente(s)` : "De los ausentes", tono: "ok" }),
      h(Indicador, { titulo: "Injustificadas", icono: "alerta", valor: totales.ausentesInjustificados, detalle: "De los ausentes", tono: "neutro" }),
      h(Indicador, { titulo: "Llegadas tarde", icono: "reloj", valor: totales.llegadasTarde, detalle: "No suman como ausentes" }),
      h(Indicador, { titulo: "Medias faltas", icono: "calendario", valor: totales.ausentesParciales, detalle: "Ausente en taller (AT) o retiro" }),
      h(Indicador, { titulo: "Presentes", icono: "usuario", valor: totales.presentesDisponible ? totales.presentes : "—", detalle: totales.presentesDisponible ? "Días con P en la planilla" : "Todavía sin planilla oficial", tono: totales.presentesDisponible ? "ok" : "neutro" })
    ),
    h(
      Tarjeta,
      { titulo: mesVisible ? `Mes a mes · ${mesVisible.etiqueta}` : "Mes a mes" },
      calendario.length > 1
        ? h(Chips, { opciones: calendario.map((item) => ({ valor: item.mes, etiqueta: item.etiqueta })), valor: mesVisible?.mes, onCambiar: setMesElegido })
        : null,
      mesVisible ? h(MesPlanilla, { mes: mesVisible }) : h(Vacio, { titulo: "Todavía no hay asistencia cargada en este ciclo." })
    ),
    h(
      Tarjeta,
      { titulo: "Detalle por fecha" },
      h(Chips, { opciones: FILTROS, valor: filtro, onCambiar: setFiltro }),
      filas.length === 0
        ? h(Vacio, { titulo: detalle.length ? "No hay registros de este tipo." : "No tenés inasistencias registradas en este ciclo." })
        : filas.map((item) =>
            h(
              View,
              { key: `${item.fecha}-${item.tipo}`, style: estilos.fila },
              h(
                View,
                { style: { flex: 1, gap: 2 } },
                h(Text, { style: estilos.fecha }, fechaCorta(item.fecha)),
                h(Text, { style: estilos.detalle }, `${item.tipoEtiqueta}${item.motivo ? ` · Motivo: ${etiquetaMotivo(item.motivo)}` : ""}`),
                h(Text, { style: estilos.detalle }, `Curso: ${item.curso ? `${item.curso}° ${item.division ?? ""}°` : "—"}`)
              ),
              h(Insignia, { texto: item.justificacionEtiqueta, tono: tonoDeEstado(item.justificacion) })
            )
          ),
      h(Nota, null, `${reglaComputo} Para justificar una inasistencia, presentá la documentación en Preceptoría.`)
    )
  );
}

const estilos = StyleSheet.create({
  grilla: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 10 },
  fila: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8, borderTopColor: PORTAL.linea, borderTopWidth: StyleSheet.hairlineWidth },
  fecha: { fontSize: 15, fontWeight: "700", color: PORTAL.titulo },
  detalle: { fontSize: 12.5, color: PORTAL.subtitulo },
  resumen: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  total: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  totalTexto: { fontSize: 12, fontWeight: "700" },
  semana: { flexDirection: "row", flexWrap: "wrap" },
  celda: { width: `${100 / 7}%`, padding: 2 },
  nombreDia: { textAlign: "center", fontSize: 11, fontWeight: "700", color: PORTAL.subtitulo },
  dia: { minHeight: 42, borderRadius: 8, borderWidth: 1, borderColor: PORTAL.linea, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" },
  finde: { backgroundColor: "#faf8f8" },
  numeroDia: { position: "absolute", top: 2, left: 4, fontSize: 9, color: PORTAL.subtitulo },
  codigo: { fontSize: 14, fontWeight: "800", color: PORTAL.titulo }
});
