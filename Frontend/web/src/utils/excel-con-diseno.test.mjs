import assert from "node:assert/strict";
import test from "node:test";
import { armarExcel } from "./excel-con-diseno.js";
import { generarNominaExcel, ETIQUETAS_NOMINA } from "../modules/students/nomina-excel.js";

const texto = (bytes) => new TextDecoder().decode(bytes);

test("arma un xlsx (zip) con hoja, estilos y filtro", () => {
  const bytes = armarExcel({ hoja: "Prueba", titulo: "T", columnas: [{ titulo: "A", clave: "a" }, { titulo: "B", clave: "b" }], filas: [{ a: "x & y", b: 3 }] });
  assert.equal(bytes[0], 0x50); // "PK"
  assert.equal(bytes[1], 0x4b);
  const contenido = texto(bytes);
  assert.ok(contenido.includes("xl/styles.xml"));
  assert.ok(contenido.includes('<autoFilter ref="A5:B6"/>'));
  assert.ok(contenido.includes("x &amp; y"));
  assert.ok(!contenido.includes("xl/drawings"), "sin logo no hay dibujo");
});

test("la nómina lleva logo, total y etiquetas de color", () => {
  const alumnos = [{ apellido: "PEREZ", nombre: "ANA", dni: "1", curso: "1°", division: "1", turno: "Mañana", condicion: "Regular", estado: "Activo" }];
  const contenido = texto(generarNominaExcel(alumnos, "Curso: 1°", new Uint8Array([0xff, 0xd8, 0xff]), new Date("2026-12-01T12:00:00")));
  assert.ok(contenido.includes("NÓMINA DE ALUMNOS"));
  assert.ok(contenido.includes("Total: 1 alumno"));
  assert.ok(contenido.includes("xl/media/image1.jpeg"));
  assert.equal(ETIQUETAS_NOMINA.condicion("Libre"), "aviso");
  assert.equal(ETIQUETAS_NOMINA.estado("Baja"), "alerta");
});
