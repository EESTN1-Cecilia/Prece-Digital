import assert from "node:assert/strict";
import test from "node:test";
import { filasDelAnio, resultadoDeMateria, resultadoTaller } from "./libro-matriz-datos.js";

const letras = (valor) => `${valor} (LETRAS)`;

test("una materia aprobada en el año sale con nota, mes y año reales", () => {
  const registro = { notas: { MATEMATICA: { informe1: "8", informe2: "9" } } };
  const [fila] = filasDelAnio(["MATEMÁTICA"], 1, registro, 2026, letras);
  assert.equal(fila.calificacion, "8.50");
  assert.equal(fila.calificacionTexto, "8.50 (LETRAS)");
  assert.equal(fila.mes, "DIC");
  assert.equal(fila.anio, "2026");
  assert.equal(fila.condicion, "REGULAR");
});

test("lo no cursado o no aprobado queda en blanco", () => {
  const sinCursar = filasDelAnio(["HISTORIA"], 4, null, 2029, letras)[0];
  assert.equal(sinCursar.calificacion, "");
  assert.equal(sinCursar.anio, "");

  const desaprobada = { notas: { HISTORIA: { informe1: "5", informe2: "6" } } };
  assert.equal(filasDelAnio(["HISTORIA"], 2, desaprobada, 2026, letras)[0].calificacion, "");
  assert.equal(resultadoDeMateria({ notas: {} }, "HISTORIA", 2026), null);
});

test("aprobada en febrero: mes FEB del año siguiente; en diciembre con 4 o mas", () => {
  const feb = { notas: { INGLES: { informe1: "4", informe2: "5", diciembre: "3", febrero: "6" } } };
  assert.deepEqual(resultadoDeMateria(feb, "INGLÉS", 2025), { nota: 6, mes: "FEB", anio: 2026 });
  const dic = { notas: { INGLES: { informe1: "4", informe2: "5", diciembre: "7" } } };
  assert.deepEqual(resultadoDeMateria(dic, "INGLÉS", 2025), { nota: 7, mes: "DIC", anio: 2025 });
});

test("TALLER de 1° a 3° es el promedio de los tres talleres, solo con los tres aprobados", () => {
  const completo = {
    notas: {
      "LENGUAJES TECNOLÓGICOS 1": { informe1: "8", informe2: "8" },
      "PROCEDIMIENTOS TÉCNICOS 1": { informe1: "9", informe2: "9" },
      "SISTEMAS TECNOLÓGICOS 1": { informe1: "10", informe2: "10" }
    }
  };
  assert.equal(resultadoTaller(completo, 1, 2026).nota, 9);
  assert.equal(filasDelAnio(["TALLER"], 1, completo, 2026, letras)[0].calificacion, "9.00");

  /* Notas guardadas con el nombre viejo, sin numero: tambien cuentan. */
  const viejo = { notas: { "LENGUAJE TECNOLOGICOS": { informe1: "8", informe2: "8" }, "PROCEDIMIENTOS TECNICOS": { informe1: "8", informe2: "8" }, "SISTEMAS TECNOLOGICOS": { informe1: "8", informe2: "8" } } };
  assert.equal(resultadoTaller(viejo, 1, 2026).nota, 8);

  const incompleto = { notas: { "LENGUAJES TECNOLÓGICOS 1": { informe1: "8", informe2: "8" } } };
  assert.equal(filasDelAnio(["TALLER"], 1, incompleto, 2026, letras)[0].calificacion, "");
});
