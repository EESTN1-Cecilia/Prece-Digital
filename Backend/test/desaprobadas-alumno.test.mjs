/* Materias aprobadas y desaprobadas del portal: solo notas numericas, con 7 o mas
   aprueba (4 o mas en diciembre y febrero), por etapa del ciclo. */
import assert from "node:assert/strict";
import test from "node:test";
import { contarMaterias } from "../modules/student-portal/student-portal.service.mjs";

const n = (nota, tipoEvaluacion = "escrito") => ({ nota, tipoEvaluacion });
const concepto = () => ({ nota: null, concepto: "TEA", tipoEvaluacion: "escrito" });
const materia = (periodos) => ({ periodos: { c1: {}, c2: {}, i1: {}, diciembre: {}, febrero: {}, final: {}, ...Object.fromEntries(Object.entries(periodos).map(([k, v]) => [k, { resultado: v }])) } });
const JUNIO = new Date(2026, 5, 10);
const SEPTIEMBRE = new Date(2026, 8, 10);

test("1er cuatrimestre: 7 o más aprueba, menos desaprueba y los conceptos no cuentan", () => {
  const materias = [materia({ c1: n(6) }), materia({ c1: n(7) }), materia({ c1: concepto() }), materia({ c1: n(4) })];
  assert.deepEqual(contarMaterias(materias, { fecha: JUNIO }), { aprobadas: 1, desaprobadas: 2, etapa: "1er cuatrimestre" });
});

test("2do cuatrimestre: el conteo se reinicia y cuenta la nota del 2do", () => {
  const materias = [materia({ c1: n(3), c2: n(8) }), materia({ c1: n(5) }), materia({ c1: n(9), c2: n(6) })];
  assert.deepEqual(contarMaterias(materias, { fecha: SEPTIEMBRE }), { aprobadas: 1, desaprobadas: 1, etapa: "2do cuatrimestre" });
});

test("diciembre o febrero con 4 o más aprueba", () => {
  const materias = [
    materia({ c2: n(5), diciembre: n(4) }),
    materia({ c2: n(5), febrero: n(3) }),
    materia({ c2: n(6), diciembre: n(2), febrero: n(6) }),
    materia({ c1: n(8), c2: n(8), final: n(8, "promedio_anual") })
  ];
  assert.deepEqual(contarMaterias(materias, { fecha: SEPTIEMBRE }), { aprobadas: 3, desaprobadas: 1, etapa: "2do cuatrimestre" });
});
