/* Excel (.xlsx) de la planilla de asistencia con el MISMO diseño que la hoja para
   imprimir: encabezado con escudo, mes, año y dias habiles; grilla de dias con
   colores por codigo (P, A, J, T, AT, —); varones y mujeres con sus totales
   diarios; totales del curso; y al pie los cuadros de Estudiantes, Asistencias /
   Inasistencias, Observaciones del mes y Firmas. Una sola hoja A4 apaisada.
   Solo exporta: no guarda nada. */

import { cargarLogo } from "../../utils/pdf-base.js";
import { armarXlsx, Estilos, Hoja } from "../../utils/xlsx-libro.js";
import { nombreArchivoAsistencias } from "./asistencias-export.js";

const BORDO = "591C23";
const OSCURO = "1E293B";
const GRIS = "64748B";
const LINEA = "B8BEC8";
const LINEA_ENC = "D9B8BC";
const SECCION = "1E293B";
const TOTALES = "EEF2F6";
const FINDE = "E2E8F0";

/* Colores de cada codigo, iguales a la pantalla. */
const CODIGOS = {
  P: { fill: "ECFDF5", color: "15803D" },
  A: { fill: "FEF2F2", color: "B91C1C", b: true },
  J: { fill: "EFF6FF", color: "1D4ED8" },
  T: { fill: "FFFBEB", color: "B45309" },
  AT: { fill: "FFF1F2", color: "9F1239", b: true },
  "—": { fill: "F1F5F9", color: "94A3B8" }
};
const PORCENTAJE = {
  "pct-good": { fill: "F0FDF4", color: "166534" },
  "pct-warning": { fill: "FFFBEB", color: "B45309" },
  "pct-danger": { fill: "FEF2F2", color: "B91C1C" }
};

/* d: { cursoActual, mesNombre, anio, diasMes, varones, mujeres, alumnos, registros,
        calcularTotalesAlumno, totalesDiarios, balanceMensual, observacionesPorAlumno,
        observacionesMes, esDocente, firmaDocente } */
export function generarAsistenciasXlsx(d, logo = null) {
  const E = new Estilos(OSCURO);
  const H = new Hoja();
  const dias = d.diasMes ?? [];
  const D = dias.length;
  const C_DIA = 3;
  const C_ASIS = C_DIA + D;
  const C_JUS = C_ASIS + 1;
  const C_INJ = C_ASIS + 2;
  const C_EF = C_ASIS + 3;
  const C_TOT = C_ASIS + 4;
  const C_PCT = C_ASIS + 5;
  const C_OBS = C_ASIS + 6;
  const ULTIMA = C_OBS;
  const curso = d.cursoActual ?? {};
  const inactivo = (dia) => dia.esFinDeSemana || Boolean(dia.efemeride);

  // --- Encabezado (filas 1-2): escudo en A, escuela y titulo; a la derecha mes, año y dias habiles
  const sEsc = E.xf({ b: true, sz: 9, color: GRIS, indent: 1 });
  const sTit = E.xf({ b: true, sz: 12, color: OSCURO, indent: 1 });
  const sCajaEti = E.xf({ sz: 7, color: GRIS, h: "center", bordes: { l: LINEA, r: LINEA, t: LINEA } });
  const sCajaVal = E.xf({ b: true, sz: 9, color: BORDO, h: "center", bordes: { l: LINEA, r: LINEA, b: LINEA } });
  H.alto(1, 20);
  H.alto(2, 22);
  const finTitulo = Math.max(C_DIA + 8, C_ASIS - 1);
  H.combinar(1, 2, 1, finTitulo, "E.E.S.T N° 1 - MONTE GRANDE", sEsc);
  const titulo = curso.materia
    ? `REGISTRO DE ASISTENCIA: ${curso.curso ?? ""} ${curso.division ?? ""}° DIVISIÓN - ${String(curso.materia).toUpperCase()} (${String(curso.turno ?? "").toUpperCase()})`
    : `REGISTRO DE ASISTENCIA: ${curso.curso ?? ""} ${curso.division ?? ""}° DIVISIÓN (${String(curso.turno ?? "").toUpperCase()})`;
  H.combinar(2, 2, 2, finTitulo, titulo, sTit);
  const cajas = [["MES DE", String(d.mesNombre ?? "").toUpperCase()], ["DEL", Number(d.anio) || d.anio], ["DÍAS HÁBILES", Number(d.balanceMensual?.diasHabiles) || 0]];
  [[C_ASIS, C_EF], [C_TOT, C_PCT], [C_OBS, C_OBS]].forEach(([c1, c2], i) => {
    H.combinar(1, c1, 1, c2, cajas[i][0], sCajaEti);
    H.combinar(2, c1, 2, c2, cajas[i][1], sCajaVal);
  });
  H.alto(3, 5);

  // --- Encabezado de la tabla (filas 4-5)
  const F1 = 4;
  const F2 = 5;
  const bordeEnc = { l: LINEA_ENC, r: LINEA_ENC, t: LINEA_ENC, b: LINEA_ENC };
  const sEnc = E.xf({ b: true, sz: 7, color: "FFFFFF", fill: BORDO, h: "center", wrap: true, bordes: bordeEnc });
  const sEncIzq = E.xf({ b: true, sz: 7, color: "FFFFFF", fill: BORDO, h: "left", indent: 1, bordes: bordeEnc });
  const sEncFinde = E.xf({ b: true, sz: 7, color: GRIS, fill: FINDE, h: "center", bordes: bordeEnc });
  H.alto(F1, 14);
  H.alto(F2, 14);
  H.combinar(F1, 1, F2, 1, "N°", sEnc);
  H.combinar(F1, 2, F2, 2, "APELLIDO/S Y NOMBRE/S", sEncIzq);
  dias.forEach((dia, i) => {
    const s = dia.esFinDeSemana ? sEncFinde : sEnc;
    H.poner(F1, C_DIA + i, Number(dia.numero), s);
    H.poner(F2, C_DIA + i, dia.letra ?? "", s);
  });
  H.combinar(F1, C_ASIS, F2, C_ASIS, "ASISTENCIA", sEnc);
  H.combinar(F1, C_JUS, F1, C_EF, "INASISTENCIA", sEnc);
  H.poner(F2, C_JUS, "JUSTIF.", sEnc);
  H.poner(F2, C_INJ, "INJUST.", sEnc);
  H.poner(F2, C_EF, "EF", sEnc);
  H.combinar(F1, C_TOT, F2, C_TOT, "TOTAL", sEnc);
  H.combinar(F1, C_PCT, F2, C_PCT, "% ASISTENCIA", sEnc);
  H.combinar(F1, C_OBS, F2, C_OBS, "OBSERVACIONES", sEnc);

  // --- Estilos de la grilla
  const lados = { l: LINEA, r: LINEA, t: LINEA, b: LINEA };
  const sNum = E.xf({ sz: 7, h: "center", bordes: lados });
  const sNombre = E.xf({ sz: 7, b: true, indent: 1, bordes: lados });
  const sCodigo = Object.fromEntries(Object.entries(CODIGOS).map(([k, v]) => [k, E.xf({ sz: 7, h: "center", bordes: lados, ...v })]));
  const sPres = E.xf({ sz: 7, b: true, h: "center", fill: "F0FDF4", color: "166534", bordes: lados });
  const sJus = E.xf({ sz: 7, b: true, h: "center", color: "1D4ED8", bordes: lados });
  const sInj = E.xf({ sz: 7, b: true, h: "center", color: "B91C1C", bordes: lados });
  const sEf = E.xf({ sz: 7, b: true, h: "center", bordes: lados });
  const sTotIn = E.xf({ sz: 7, b: true, h: "center", fill: "FEF2F2", color: "991B1B", bordes: lados });
  const sPct = Object.fromEntries(Object.entries(PORCENTAJE).map(([k, v]) => [k, E.xf({ sz: 7, b: true, h: "center", bordes: lados, ...v })]));
  const sObs = E.xf({ sz: 7, color: GRIS, indent: 1, bordes: lados });
  const sSeccion = E.xf({ b: true, sz: 8, color: "FFFFFF", fill: SECCION, indent: 1, bordes: lados });
  const sTotEti = E.xf({ sz: 7, b: true, color: OSCURO, fill: "F8FAFC", indent: 1, bordes: lados });
  const sTotVal = E.xf({ sz: 7, h: "center", fill: "F8FAFC", bordes: lados });
  const sTotEtiGen = E.xf({ sz: 7, b: true, color: OSCURO, fill: TOTALES, indent: 1, bordes: lados });
  const sTotValGen = E.xf({ sz: 7, b: true, h: "center", fill: TOTALES, bordes: lados });
  const sVacio = E.xf({ sz: 7, bordes: lados });
  const sVacioGen = E.xf({ sz: 7, fill: TOTALES, bordes: lados });
  const vacioOMas = (n) => (Number(n) ? Number(n) : "—");

  let r = F2 + 1;
  const filaAlumno = (al) => {
    const reg = d.registros?.[al.orden] ?? {};
    const tot = d.calcularTotalesAlumno ? d.calcularTotalesAlumno(al.orden) : {};
    H.poner(r, 1, Number(al.orden) || al.orden, sNum);
    H.poner(r, 2, `${al.apellido ?? ""}, ${al.nombre ?? ""}`.replace(/^,\s*|,\s*$/g, ""), sNombre);
    dias.forEach((dia, i) => {
      const valor = reg[dia.numero] || (inactivo(dia) ? "—" : "P");
      H.poner(r, C_DIA + i, valor, sCodigo[valor] ?? sCodigo["—"]);
    });
    H.poner(r, C_ASIS, Number(tot.presentes) || 0, sPres);
    H.poner(r, C_JUS, vacioOMas(tot.ausentesJust), sJus);
    H.poner(r, C_INJ, vacioOMas(tot.ausentesInjust), sInj);
    H.poner(r, C_EF, vacioOMas(tot.ef), sEf);
    H.poner(r, C_TOT, Number(tot.totalInasistencias) || 0, sTotIn);
    H.poner(r, C_PCT, tot.porcentajeAsistencia ?? "100%", sPct[tot.porcentajeClass] ?? sPct["pct-good"]);
    H.poner(r, C_OBS, d.observacionesPorAlumno?.[al.orden] ?? "", sObs);
    H.alto(r, 12);
    r += 1;
  };
  const filaTotal = (etiqueta, valores, general = false) => {
    H.poner(r, 1, null, general ? sVacioGen : sTotEti);
    H.poner(r, 2, etiqueta, general ? sTotEtiGen : sTotEti);
    dias.forEach((dia, i) => H.poner(r, C_DIA + i, valores(dia), general ? sTotValGen : sTotVal));
    H.combinar(r, C_ASIS, r, ULTIMA, null, general ? sVacioGen : sVacio);
    H.alto(r, 11);
    r += 1;
  };
  const diario = (mapa) => (dia) => (inactivo(dia) ? "—" : Number(mapa?.[dia.numero]) || 0);
  const t = d.totalesDiarios ?? {};
  const seccion = (titulo, lista, prefijo, presentes, ausentes, inscriptos) => {
    H.combinar(r, 1, r, ULTIMA, titulo, sSeccion);
    H.alto(r, 12);
    r += 1;
    lista.forEach(filaAlumno);
    filaTotal(`${prefijo} PRESENTES`, diario(presentes));
    filaTotal(`${prefijo} AUSENTES`, diario(ausentes));
    filaTotal(`${prefijo} ${inscriptos}`, () => lista.length);
  };
  const varones = d.varones ?? [];
  const mujeres = d.mujeres ?? [];
  seccion("VARONES", varones, "VARONES", t.varonesPresentes, t.varonesAusentes, "INSCRIPTOS");
  seccion("MUJERES", mujeres, "MUJERES", t.mujeresPresentes, t.mujeresAusentes, "INSCRIPTAS");
  /* Alumnos sin genero cargado: tambien figuran, para que no falte nadie. */
  const otros = (d.alumnos ?? []).filter((al) => !varones.includes(al) && !mujeres.includes(al));
  if (otros.length) {
    H.combinar(r, 1, r, ULTIMA, "SIN GÉNERO CARGADO", sSeccion);
    H.alto(r, 12);
    r += 1;
    otros.forEach(filaAlumno);
  }
  filaTotal("ALUMNOS PRESENTES", diario(t.totalPresentes), true);
  filaTotal("ALUMNOS AUSENTES", diario(t.totalAusentes), true);
  filaTotal("ALUMNOS INSCRIPTOS", () => (d.alumnos ?? []).length, true);

  // --- Pie: 4 cuadros (Estudiantes | Asistencias / Inasistencias | Observaciones | Firmas)
  r += 1;
  const P = r;
  const b = d.balanceMensual ?? {};
  const sCuadroTit = E.xf({ b: true, sz: 7, color: OSCURO, fill: "F1F5F9", indent: 1, bordes: lados });
  const sCuadroEti = E.xf({ sz: 7, color: OSCURO, indent: 1, bordes: lados });
  const sCuadroVal = E.xf({ sz: 7, b: true, h: "right", bordes: lados });
  const sCuadroEtiR = E.xf({ sz: 7, b: true, color: OSCURO, fill: "F8FAFC", indent: 1, bordes: lados });
  const sCuadroValR = E.xf({ sz: 7, b: true, h: "right", fill: "F8FAFC", bordes: lados });
  const cuadro = (c1, c2, cv1, cv2, tituloCuadro, filas) => {
    H.combinar(P, c1, P, cv2, tituloCuadro, sCuadroTit);
    filas.forEach(([eti, valor], i) => {
      const resaltada = i === filas.length - 1;
      H.combinar(P + 1 + i, c1, P + 1 + i, c2, eti, resaltada ? sCuadroEtiR : sCuadroEti);
      H.combinar(P + 1 + i, cv1, P + 1 + i, cv2, valor, resaltada ? sCuadroValR : sCuadroVal);
    });
  };
  const n = (v) => (Number.isFinite(Number(v)) && String(v).trim() !== "" ? Number(v) : v);
  // Cuadro 1 en N° + nombre y los 3 primeros dias
  cuadro(1, 2, C_DIA, C_DIA + 2, "ESTUDIANTES", [
    ["MATRICULADAS/OS 1° DÍA", n(b.matriculaInicial ?? 0)],
    ["ENTRADAS", n(b.entradas ?? 0)],
    ["SALIDAS", n(b.salidas ?? 0)],
    ["MATRICULADAS/OS ÚLTIMO DÍA", n(b.matriculaFinal ?? 0)]
  ]);
  // Cuadro 2 y 3 repartidos en los dias
  const c2a = C_DIA + 4;
  const anchoDias = Math.max(D - 4, 8);
  const c2b = c2a + Math.floor(anchoDias * 0.4) - 1;
  cuadro(c2a, c2b - 3, c2b - 2, c2b, "ASISTENCIAS / INASISTENCIAS", [
    ["TOTAL DE ASISTENCIA", n(b.totalAsistencia ?? 0)],
    ["TOTAL DE INASISTENCIA", n(b.totalInasistencia ?? 0)],
    ["ASISTENCIA MEDIA", n(b.asistenciaMedia ?? 0)],
    ["% DE ASISTENCIA", b.porcentajeAsistencia ?? "100%"]
  ]);
  const c3a = c2b + 2;
  const c3b = C_ASIS - 1;
  const efem = d.observacionesMes ?? [];
  H.combinar(P, c3a, P, c3b, `OBSERVACIONES DEL MES DE ${String(d.mesNombre ?? "").toUpperCase()}`, sCuadroTit);
  H.combinar(
    P + 1, c3a, P + 4, c3b,
    efem.length ? efem.map((e) => `${e.dia}: ${e.descripcion}`).join("\n") : "Sin jornadas especiales registradas para este mes.",
    E.xf({ sz: 7, i: !efem.length, color: efem.length ? OSCURO : GRIS, v: "top", wrap: true, indent: 1, bordes: lados })
  );
  // Cuadro 4: firmas, debajo de los totales
  const sMarco = E.xf({ bordes: { l: LINEA, r: LINEA, t: LINEA } });
  const sFirma = E.xf({ b: true, sz: 7, h: "center", bordes: { t: OSCURO } });
  const sFirmaSub = E.xf({ sz: 6, color: GRIS, h: "center", wrap: true });
  H.combinar(P, C_ASIS, P + 2, ULTIMA, null, sMarco);
  H.combinar(P + 3, C_ASIS, P + 3, C_TOT, d.esDocente ? "FIRMA DOCENTE" : "FIRMA PRECEPTOR", sFirma);
  H.combinar(P + 4, C_ASIS, P + 4, C_TOT, d.firmaDocente ?? "", sFirmaSub);
  H.combinar(P + 3, C_PCT, P + 3, ULTIMA, "FIRMA DE SUPERVISIÓN", sFirma);
  H.combinar(P + 4, C_PCT, P + 4, ULTIMA, "Secretaría / Dirección", sFirmaSub);
  for (let i = 0; i <= 4; i += 1) H.alto(P + i, 12);
  const finArea = P + 4;

  const anchos = [5.5, 30, ...dias.map(() => 3.3), 8, 6.5, 6.5, 4.5, 6, 8.5, 22];
  return armarXlsx({
    estilos: E,
    hoja: H,
    nombreHoja: "Asistencias",
    anchos,
    ultimaCol: ULTIMA,
    ultimaFila: finArea,
    congelar: { filas: F2, columnas: 2 },
    pagina: { papel: 9, orientacion: "landscape", margenes: { left: 0.4, right: 0.15, top: 0.2, bottom: 0.2 } },
    logo,
    logoPx: 30
  });
}

export async function descargarAsistenciasXlsx(datos) {
  const logo = await cargarLogo().catch(() => null);
  const bytes = generarAsistenciasXlsx(datos, logo);
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivoAsistencias(datos, "xlsx");
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
