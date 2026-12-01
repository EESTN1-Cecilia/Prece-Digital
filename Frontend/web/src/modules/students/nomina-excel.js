/* Nomina de alumnos en Excel con diseno institucional (banda bordo con logo,
   encabezado fijo con filtros, cebra y etiquetas de color). */

import { cargarLogo } from "../../utils/pdf-base.js";
import { armarExcel, binarioABytes, descargarExcel } from "../../utils/excel-con-diseno.js";

const COLUMNAS = [
  { titulo: "N°", valor: (_alumno, i) => i + 1, ancho: 8, alinear: "centro", gris: true },
  { titulo: "Apellido", clave: "apellido", ancho: 26, negrita: true },
  { titulo: "Nombre", clave: "nombre", ancho: 26 },
  { titulo: "DNI", clave: "dni", ancho: 14, alinear: "centro" },
  { titulo: "Curso", clave: "curso", ancho: 9, alinear: "centro" },
  { titulo: "División", clave: "division", ancho: 10, alinear: "centro" },
  { titulo: "Turno", clave: "turno", ancho: 11, alinear: "centro" },
  { titulo: "Grupo de taller", clave: "grupoTaller", ancho: 15, alinear: "centro" },
  { titulo: "Condición", clave: "condicion", ancho: 14 },
  { titulo: "Estado", clave: "estado", ancho: 12 }
];

const minus = (valor) => String(valor ?? "").trim().toLowerCase();

export const ETIQUETAS_NOMINA = {
  condicion: (valor) => (minus(valor) === "regular" ? "ok" : minus(valor) ? "aviso" : "neutro"),
  estado: (valor) => (minus(valor) === "activo" ? "ok" : /baja|inactiv|egres/.test(minus(valor)) ? "alerta" : "neutro")
};

export function generarNominaExcel(alumnos = [], filtrosTexto = "", logo = null, fecha = new Date()) {
  const filas = alumnos.map((alumno) => ({
    apellido: alumno.apellido ?? "",
    nombre: alumno.nombre ?? "",
    dni: alumno.dni ?? "",
    curso: alumno.curso ?? "",
    division: alumno.division ?? "",
    turno: alumno.turno ?? "",
    grupoTaller: alumno.grupoTaller || "—",
    condicion: alumno.condicion ?? "",
    estado: alumno.estado ?? ""
  }));
  const partes = [`Total: ${alumnos.length} ${alumnos.length === 1 ? "alumno" : "alumnos"}`, `Generado el ${fecha.toLocaleDateString("es-AR")}`];
  if (filtrosTexto) partes.push(filtrosTexto);
  return armarExcel({
    hoja: "Nómina",
    escuela: "E.E.S.T. N° 1 «Cecilia Berdichevsky» · Monte Grande",
    titulo: "NÓMINA DE ALUMNOS",
    detalle: partes.join("   ·   "),
    columnas: COLUMNAS,
    filas,
    etiquetas: ETIQUETAS_NOMINA,
    logo,
    pie: "Documento generado por Prece.Digital"
  });
}

export async function descargarNominaExcel(alumnos, filtrosTexto = "") {
  const logo = await cargarLogo();
  const bytes = generarNominaExcel(alumnos, filtrosTexto, logo ? binarioABytes(logo.sobreBordo) : null);
  descargarExcel(bytes, `Nomina_alumnos_${new Date().toISOString().slice(0, 10)}.xlsx`);
}
