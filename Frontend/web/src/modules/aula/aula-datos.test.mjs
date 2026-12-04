import assert from "node:assert/strict";
import test from "node:test";
import { armarHoy, diasParaFecha, porcentaje, textoPlano, textoPlazo, resultadoEnUrl, textoDeMotivo, claseArchivo, medidasReducidas, problemaDeArchivo, tamanoLegible, codigoMateria, fechaCorta, formatoNota, iniciales, localAIso, nombreAlumno, problemaDePregunta, promedioColumna, seccionValida, tonoNota, valoracionDe } from "./aula-datos.js";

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

test("textoPlano quita el formato de la devolución", () => {
  assert.equal(textoPlano("<p><b>Muy bien</b> &amp; seguí así</p><ul><li>uno</li><li>dos</li></ul>"), "Muy bien & seguí así uno dos");
  assert.equal(textoPlano(null), "");
});

test("plazos de entrega en día calendario de Argentina", () => {
  const ahora = new Date("2026-12-04T12:00:00-03:00");
  assert.equal(diasParaFecha("2026-12-04T09:30:00-03:00", ahora), 0);
  assert.equal(diasParaFecha("2026-12-05T23:59:00-03:00", ahora), 1);
  assert.equal(diasParaFecha("2026-12-01T10:00:00-03:00", ahora), -3);
  assert.equal(diasParaFecha(null, ahora), null);
  assert.equal(textoPlazo(0), "vence hoy");
  assert.equal(textoPlazo(1), "falta 1 día");
  assert.equal(textoPlazo(7), "faltan 7 días");
  assert.equal(textoPlazo(-1), "venció ayer");
  assert.equal(textoPlazo(-3), "venció hace 3 días");
});

test("porcentaje de entregas", () => {
  assert.equal(porcentaje(3, 33), 9);
  assert.equal(porcentaje(0, 0), 0);
  assert.equal(porcentaje(33, 33), 100);
});

test("bloque Hoy: vigentes, próxima fecha y entregas", () => {
  const eventos = [
    { id: 1, titulo: "Fin de clases", categoria: "inicio_fin_clases", fechaInicio: "2026-12-11", fechaFin: null },
    { id: 2, titulo: "Feriado", categoria: "feriado", fechaInicio: "2026-12-04", fechaFin: null },
    { id: 3, titulo: "Receso", categoria: "receso", fechaInicio: "2026-12-20", fechaFin: "2026-12-31" }
  ];
  const r = armarHoy({ eventos, hoy: "2026-12-04", entregasHoy: [{ titulo: "TP" }] });
  assert.deepEqual(r.vigentes.map((e) => e.id), [2]);
  assert.equal(r.proximo.id, 1);
  assert.equal(r.importantes, 2);
  assert.equal(r.esFeriado, true);
  const sin = armarHoy({ eventos: [], hoy: "2026-12-04" });
  assert.equal(sin.proximo, null);
  assert.equal(sin.importantes, 0);
});
