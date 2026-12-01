/* "Materias desaprobadas" del portal: 6 o menos segun la etapa del ciclo,
   reiniciando el conteo en cada cuatrimestre y con la nota final. */
import assert from "node:assert/strict";
import test from "node:test";
import { contarDesaprobadas } from "../modules/student-portal/student-portal.service.mjs";

const r = (estado, tipoEvaluacion = "escrito") => ({ estado, tipoEvaluacion });
const materia = (periodos) => ({ periodos: { c1: {}, c2: {}, i1: {}, diciembre: {}, febrero: {}, final: {}, ...Object.fromEntries(Object.entries(periodos).map(([k, v]) => [k, { resultado: v }])) } });
const JUNIO = new Date(2026, 5, 10);
const SEPTIEMBRE = new Date(2026, 8, 10);

test("en el 1er cuatrimestre cuentan las notas de 6 o menos del 1ro", () => {
  const materias = [materia({ c1: r("debajo_de_6") }), materia({ c1: r("aprobada") }), materia({ c1: r("tep") })];
  assert.deepEqual(contarDesaprobadas(materias, { fecha: JUNIO }), { total: 2, etapa: "1er cuatrimestre" });
});

test("en el 2do cuatrimestre el conteo se reinicia y cuenta la nota del 2do", () => {
  const materias = [materia({ c1: r("debajo_de_6"), c2: r("aprobada") }), materia({ c1: r("debajo_de_6") }), materia({ c1: r("aprobada"), c2: r("debajo_de_6") })];
  assert.deepEqual(contarDesaprobadas(materias, { fecha: SEPTIEMBRE }), { total: 1, etapa: "2do cuatrimestre" });
});

test("con nota final (diciembre, febrero o anual) cuenta la final", () => {
  const materias = [
    materia({ c2: r("debajo_de_6"), diciembre: r("aprobada") }),
    materia({ c2: r("aprobada"), febrero: r("debajo_de_6") }),
    materia({ c1: r("aprobada"), c2: r("aprobada"), final: r("aprobada", "promedio_anual") })
  ];
  assert.equal(contarDesaprobadas(materias, { fecha: SEPTIEMBRE }).total, 1);
});
