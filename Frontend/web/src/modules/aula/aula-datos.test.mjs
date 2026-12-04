import assert from "node:assert/strict";
import test from "node:test";
import { resultadoEnUrl, textoDeMotivo, claseArchivo, medidasReducidas, problemaDeArchivo, tamanoLegible, codigoMateria, fechaCorta, formatoNota, iniciales, localAIso, nombreAlumno, problemaDePregunta, promedioColumna, seccionValida, tonoNota, valoracionDe } from "./aula-datos.js";

test("códigos, iniciales y nombres", () => {
  assert.equal(codigoMateria("Matemática"), "MAT");
  assert.equal(codigoMateria("Laboratorio de Programación"), "LAB");
  assert.equal(iniciales("Laura Medina"), "LM");
  assert.equal(iniciales("pgareis@abc.gob.ar"), "P");
  assert.equal(nombreAlumno({ apellido: "Acosta", nombre: "Martina" }), "ACOSTA, Martina");
  assert.equal(seccionValida("trabajos"), "trabajos");
  assert.equal(seccionValida("otra"), "muro");
});

test("notas: TEA desde 7, formato con coma y tono del casillero", () => {
  assert.equal(valoracionDe(7), "TEA");
  assert.equal(valoracionDe(6.9), "TEP");
  assert.equal(valoracionDe(null), null);
  assert.equal(formatoNota(6.6), "6,6");
  assert.equal(formatoNota(9), "9");
  assert.equal(formatoNota(null), "—");
  assert.equal(tonoNota({ estado: "corregido", nota: 8 }), "ok");
  assert.equal(tonoNota({ estado: "corregido", nota: 5 }), "aviso");
  assert.equal(tonoNota({ estado: "sin_entregar", nota: null }), "alerta");
  assert.equal(tonoNota(null), "vacio");
});

test("fechas en hora de Argentina", () => {
  assert.equal(fechaCorta("2026-12-10T23:59:00-03:00"), "jue 10/12 · 23:59");
  assert.equal(fechaCorta("2026-12-14T08:00:00-03:00", { conHora: false }), "lun 14/12");
  assert.equal(localAIso("2026-12-10T23:59"), "2026-12-10T23:59:00-03:00");
  assert.equal(localAIso(""), null);
});

test("promedio de columna y validación de preguntas", () => {
  const filas = [{ notas: { "trabajo-1": { estado: "corregido", nota: 8 } } }, { notas: { "trabajo-1": { estado: "sin_entregar", nota: null } } }, { notas: { "trabajo-1": null } }];
  assert.equal(promedioColumna(filas, "trabajo-1"), 4.5);
  assert.equal(promedioColumna(filas, "trabajo-2"), null);
  assert.equal(problemaDePregunta({ tipo: "opcion", enunciado: "¿?", opciones: [{ texto: "a" }, { texto: "b" }] }), "Marcá cuál es la correcta.");
  assert.equal(problemaDePregunta({ tipo: "vf", enunciado: "Sí" }), null);
});

test("adjuntos: tipos, tamaño y fotos reducidas", () => {
  assert.equal(claseArchivo("Guía.PDF").etiqueta, "PDF");
  assert.equal(claseArchivo("tabla.xlsx").tono, "xls");
  assert.equal(tamanoLegible(2.4 * 1024 * 1024), "2,4 MB");
  assert.equal(tamanoLegible(180 * 1024), "180 KB");
  assert.equal(problemaDeArchivo("virus.exe", 10), "Tipo no permitido: subí PDF, Word, Excel, PowerPoint, JPG, PNG o ZIP.");
  assert.match(problemaDeArchivo("guia.pdf", 6 * 1024 * 1024), /máximo es 5 MB/);
  assert.equal(problemaDeArchivo("foto.jpg", 1000), null);
  assert.deepEqual(medidasReducidas(4000, 3000), { ancho: 1600, alto: 1200 });
  assert.deepEqual(medidasReducidas(800, 600), { ancho: 800, alto: 600 });
});

test("el resultado de conectar Drive se lee de la URL y se limpia", () => {
  const cambios = [];
  const historial = { replaceState: (...args) => cambios.push(args[2]) };
  assert.deepEqual(resultadoEnUrl({ search: "?drive=ok", pathname: "/", hash: "#/aula" }, historial), { ok: true });
  assert.deepEqual(resultadoEnUrl({ search: "?drive=error&motivo=otra_cuenta&x=1", pathname: "/", hash: "#/aula" }, historial), { ok: false, motivo: "otra_cuenta" });
  assert.deepEqual(cambios, ["/#/aula", "/?x=1#/aula"]);
  assert.equal(resultadoEnUrl({ search: "", pathname: "/", hash: "#/aula" }, historial), null);
  assert.match(textoDeMotivo("otra_cuenta"), /cuenta de Google distinta/);
  assert.match(textoDeMotivo("inventado"), /no pudo completar/);
});
