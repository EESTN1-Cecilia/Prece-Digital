/* Mis Asistencias: totales, planilla mes a mes (dia por dia) y detalle por fecha. Solo lectura. */

import React, { useState } from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";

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
const NOMBRES_MES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/* Meses para elegir: de marzo a diciembre del ciclo (sin pasar del mes actual)
   y cualquier otro mes que tenga registros. */
export function mesesDelCiclo(ciclo, calendario = [], hoy = new Date()) {
  const claves = new Set(calendario.map((item) => item.mes));
  const ultimo = Number(ciclo) < hoy.getFullYear() ? 12 : Math.min(12, hoy.getMonth() + 1);
  for (let mes = 3; mes <= ultimo; mes += 1) claves.add(`${ciclo}-${String(mes).padStart(2, "0")}`);
  return [...claves].sort().map((clave) => {
    const [anio, mes] = clave.split("-").map(Number);
    return { mes: clave, etiqueta: `${NOMBRES_MES[mes - 1]} ${anio}` };
  });
}

/* Lista desplegable de meses con flechas para pasar al anterior o al siguiente. */
function SelectorMes({ meses, valor, onCambiar }) {
  const [abierto, setAbierto] = useState(false);
  const posicion = meses.findIndex((item) => item.mes === valor);
  const actual = meses[posicion];
  const flecha = (texto, destino, etiqueta) =>
    h(
      Pressable,
      {
        onPress: () => destino && onCambiar(destino.mes),
        disabled: !destino,
        accessibilityRole: "button",
        accessibilityLabel: etiqueta,
        style: [estilos.flecha, !destino && { opacity: 0.35 }]
      },
      h(Text, { style: estilos.flechaTexto }, texto)
    );

  return h(
    View,
    { style: { gap: 6 } },
    h(
      View,
      { style: estilos.navegar },
      flecha("‹", meses[posicion - 1], "Mes anterior"),
      h(
        Pressable,
        { onPress: () => setAbierto((v) => !v), accessibilityRole: "button", accessibilityLabel: "Elegir mes", style: estilos.desplegable },
        h(Text, { style: estilos.desplegableTexto }, actual?.etiqueta ?? "Elegir mes"),
        h(Text, { style: estilos.desplegableTexto }, abierto ? "▴" : "▾")
      ),
      flecha("›", meses[posicion + 1], "Mes siguiente")
    ),
    abierto
      ? h(
        View,
        { style: estilos.lista },
        meses.map((item) =>
          h(
            Pressable,
            {
              key: item.mes,
              onPress: () => {
                onCambiar(item.mes);
                setAbierto(false);
              },
              accessibilityRole: "button",
              accessibilityState: { selected: item.mes === valor },
              style: [estilos.opcion, item.mes === valor && estilos.opcionActiva]
            },
            h(Text, { style: [estilos.opcionTexto, item.mes === valor && estilos.opcionTextoActiva] }, item.etiqueta)
          )
        )
      )
      : null
  );
}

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
  const meses = mesesDelCiclo(cicloLectivo, calendario);
  const mesActual = meses.find((item) => item.mes === mesElegido) ?? meses.find((item) => item.mes === calendario[0]?.mes) ?? meses[meses.length - 1] ?? null;
  const mesVisible = mesActual ? (calendario.find((item) => item.mes === mesActual.mes) ?? { ...mesActual, conPlanilla: false, dias: [], resumen: {} }) : null;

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
      { titulo: "Mes a mes" },
      meses.length ? h(SelectorMes, { meses, valor: mesActual?.mes, onCambiar: setMesElegido }) : null,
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
  codigo: { fontSize: 14, fontWeight: "800", color: PORTAL.titulo },
  navegar: { flexDirection: "row", alignItems: "center", gap: 8 },
  flecha: { width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: PORTAL.linea, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" },
  flechaTexto: { fontSize: 22, fontWeight: "700", color: "#7a2530" },
  desplegable: { flex: 1, height: 40, borderRadius: 10, borderWidth: 1, borderColor: PORTAL.linea, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#ffffff" },
  desplegableTexto: { fontSize: 15, fontWeight: "700", color: "#7a2530" },
  lista: { borderRadius: 10, borderWidth: 1, borderColor: PORTAL.linea, backgroundColor: "#ffffff", overflow: "hidden" },
  opcion: { paddingVertical: 10, paddingHorizontal: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: PORTAL.linea },
  opcionActiva: { backgroundColor: "#f6eced" },
  opcionTexto: { fontSize: 14.5, color: PORTAL.titulo },
  opcionTextoActiva: { fontWeight: "800", color: "#7a2530" }
});
