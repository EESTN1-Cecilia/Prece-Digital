import test from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { generarAsistenciasXlsx } from "./asistencias-xlsx.js";

/* Lee un archivo del zip (sin compresion o deflate). */
function leerZip(bytes, nombre) {
  const b = Buffer.from(bytes);
  for (let i = 0; i < b.length - 30; i += 1) {
    if (b.readUInt32LE(i) !== 0x04034b50) continue;
    const metodo = b.readUInt16LE(i + 8);
    const tam = b.readUInt32LE(i + 18);
    const largoNombre = b.readUInt16LE(i + 26);
    const extra = b.readUInt16LE(i + 28);
    const n = b.toString("utf8", i + 30, i + 30 + largoNombre);
    const inicio = i + 30 + largoNombre + extra;
    if (n === nombre) {
      const datos = b.subarray(inicio, inicio + tam);
      return (metodo === 8 ? inflateRawSync(datos) : datos).toString("utf8");
    }
  }
  return null;
}

const LET = ["DO", "LU", "MA", "MI", "JU", "VI", "SA"];
const diasMes = Array.from({ length: 30 }, (_, i) => ({ numero: i + 1, letra: LET[i % 7], esFinDeSemana: i % 7 === 0 || i % 7 === 6, efemeride: null }));
const alumnos = [
  { orden: 1, apellido: "PEREZ", nombre: "Juan", genero: "M" },
  { orden: 2, apellido: "GOMEZ", nombre: "Ana", genero: "F" }
];

test("el Excel de asistencia tiene el diseño de la hoja impresa en una sola hoja apaisada", () => {
  const bytes = generarAsistenciasXlsx({
    cursoActual: { curso: "1°", division: "1", turno: "Mañana" },
    mesNombre: "Noviembre",
    anio: 2026,
    diasMes,
    alumnos,
    varones: [alumnos[0]],
    mujeres: [alumnos[1]],
    registros: { 1: { 2: "A", 3: "J", 4: "T", 5: "AT" } },
    calcularTotalesAlumno: () => ({ presentes: 20, ausentesJust: 1, ausentesInjust: 1.5, ef: 0, totalInasistencias: 2.5, porcentajeAsistencia: "88.9%", porcentajeClass: "pct-good" }),
    totalesDiarios: {},
    balanceMensual: { diasHabiles: 21, porcentajeAsistencia: "98%" },
    esDocente: false
  });
  const hoja = leerZip(bytes, "xl/worksheets/sheet1.xml");
  for (const texto of ["REGISTRO DE ASISTENCIA: 1° 1° DIVISIÓN (MAÑANA)", "VARONES", "MUJERES", "VARONES PRESENTES", "MUJERES INSCRIPTAS", "ALUMNOS INSCRIPTOS", "ESTUDIANTES", "ASISTENCIAS / INASISTENCIAS", "OBSERVACIONES DEL MES DE NOVIEMBRE", "FIRMA PRECEPTOR", "FIRMA DE SUPERVISIÓN", "% ASISTENCIA"]) {
    assert.ok(hoja.includes(texto), texto);
  }
  for (const codigo of ["A", "J", "T", "AT"]) assert.ok(hoja.includes(`<t xml:space="preserve">${codigo}</t>`), codigo);
  assert.match(hoja, /orientation="landscape" fitToWidth="1" fitToHeight="1"/);
  assert.match(hoja, /<pageMargins left="0.4"/);
});
