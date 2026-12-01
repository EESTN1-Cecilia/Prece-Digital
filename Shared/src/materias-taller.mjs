/* Que materias se dictan por grupo de taller (y no a todo el curso). Lo usan el
   backend y el frontend para clasificar las materias de cada curso. */

import { PLANES_BOLETIN, claveMateria } from "./planes-boletin.mjs";

function normalizar(texto) {
  return String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();
}

/* Taller: los talleres del Ciclo Basico (TCO especifica), los laboratorios, el
   desarrollo de aplicaciones web y, en 7.°, practicas, proyectos e instalacion. */
export function esMateriaDeTaller(anio, materia) {
  const nombre = normalizar(materia);
  if (!nombre) return false;
  const plan = PLANES_BOLETIN[Number(anio)];
  const talleresBasico = new Set((plan?.tcoEspecifica ?? []).map(claveMateria));
  if (talleresBasico.has(claveMateria(materia))) return true;
  if (/^(LABORATORIO|TALLER)\b/.test(nombre) || nombre.includes("DESARROLLO DE APLICACIONES WEB")) return true;
  if (Number(anio) === 7 && /^(PRACTICAS PROFESIONALIZANTES|PROYECTO|INSTALACION)/.test(nombre)) return true;
  return false;
}

/* Materias del plan para un curso: [{ materia, tipo: "aula" | "taller", area, orden }].
   `tecnicatura`: "Técnico en Programación" / "Técnico en Informática" (desde 4.°). */
export function planDelCurso(anio, tecnicatura = null) {
  const plan = PLANES_BOLETIN[Number(anio)];
  if (!plan) return [];
  const clave = /program/i.test(String(tecnicatura ?? "")) ? "programacion" : /inform/i.test(String(tecnicatura ?? "")) ? "informatica" : null;
  const grupos = [
    ["Formación general", plan.formacionGeneral ?? []],
    ["TCO. específica / taller", plan.tcoEspecifica ?? []],
    ["Formación técnica", clave ? (plan.orientaciones?.[clave] ?? []) : []]
  ];
  const lista = [];
  const vistos = new Set();
  for (const [area, materias] of grupos) {
    for (const materia of materias) {
      const k = claveMateria(materia);
      if (vistos.has(k)) continue;
      vistos.add(k);
      lista.push({ materia, tipo: esMateriaDeTaller(anio, materia) ? "taller" : "aula", area, orden: lista.length + 1 });
    }
  }
  return lista;
}
