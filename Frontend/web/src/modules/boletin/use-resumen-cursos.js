import { useEffect, useMemo, useState } from "react";
import { BoletinOficialService } from "./boletin-oficial-service.js";
import { buscarNota } from "./boletin-oficial-datos.js";

/* Indicadores "calificado / sin calificar" de las pantallas. Salen del backend
   (resumen por curso y division), la misma fuente que la planilla, el boletin
   oficial y el portal del alumno: no dependen de lo que haya en el navegador. */

const digitos = (valor) => String(valor ?? "").replace(/\D/g, "");
export const claveCurso = (curso, division) => `${digitos(curso)}-${digitos(division)}`;

/* `items`: cualquier lista con { curso | anio, division | numDivision }. */
export function useResumenCursos(items) {
  const [resumenes, setResumenes] = useState(() => new Map());
  const [version, setVersion] = useState(0);

  const claves = useMemo(() => {
    const unicas = new Set();
    for (const item of items ?? []) {
      const clave = claveCurso(item?.anio ?? item?.curso, item?.numDivision ?? item?.division);
      if (!clave.startsWith("-") && !clave.endsWith("-")) unicas.add(clave);
    }
    return [...unicas].sort().join("|");
  }, [items]);

  useEffect(() => {
    const alActualizar = () => setVersion((v) => v + 1);
    window.addEventListener("prece:calificaciones-updated", alActualizar);
    window.addEventListener("prece:boletin-updated", alActualizar);
    return () => {
      window.removeEventListener("prece:calificaciones-updated", alActualizar);
      window.removeEventListener("prece:boletin-updated", alActualizar);
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    const lista = claves ? claves.split("|") : [];
    if (lista.length === 0) return undefined;

    Promise.all(
      lista.map(async (clave) => {
        const [curso, division] = clave.split("-");
        try {
          return [clave, await BoletinOficialService.resumenDeCurso({ ciclo: new Date().getFullYear(), curso, division })];
        } catch {
          return [clave, null];
        }
      })
    ).then((pares) => vigente && setResumenes(new Map(pares)));

    return () => {
      vigente = false;
    };
  }, [claves, version]);

  return resumenes;
}

export function alumnoTieneNotas(resumenes, alumno) {
  return Boolean(resumenes.get(claveCurso(alumno?.curso, alumno?.division))?.conNotas?.includes(alumno?.id));
}

/* `clavesMateria`: nombres con los que puede figurar la materia en el plan. */
export function materiaTieneNotas(resumenes, curso, division, clavesMateria) {
  const resumen = resumenes.get(claveCurso(curso, division));
  return Boolean(resumen && clavesMateria.some((clave) => buscarNota(resumen.materias, clave)));
}

/* Estado de calificaciones, con tres valores:
     "asentadas"   -> completo (todas las materias del boletin, o todos los alumnos
                      de la catedra, con los dos informes cuatrimestrales);
     "pendiente"   -> hay al menos una calificacion cargada;
     "sin_registro"-> no hay ninguna.
   null: todavia no llego el resumen del curso. */
export const ESTADOS_CALIFICACION = {
  asentadas: "Calificaciones asentadas",
  pendiente: "Pendiente de carga",
  sin_registro: "Sin registro de calificación"
};

const DESDE_ALUMNO = { completo: "asentadas", parcial: "pendiente", sin_notas: "sin_registro" };

export function estadoBoletinAlumno(resumenes, alumno) {
  const resumen = resumenes.get(claveCurso(alumno?.curso, alumno?.division));
  if (!resumen) return null;
  const estado = resumen.estadoAlumnos?.[alumno?.id];
  if (estado) return DESDE_ALUMNO[estado] ?? "pendiente";
  return resumen.conNotas?.includes(alumno?.id) ? "pendiente" : "sin_registro";
}

/* `alumnoIds`: para un grupo de taller, solo sus alumnos (null = toda la division). */
export function estadoCalificacionMateria(resumenes, curso, division, clavesMateria, alumnoIds = null) {
  const resumen = resumenes.get(claveCurso(curso, division));
  if (!resumen) return null;
  let entrada = null;
  for (const clave of clavesMateria) {
    entrada = buscarNota(resumen.materiasAlumnos, clave);
    if (entrada) break;
  }
  if (!entrada) {
    /* Backend anterior sin materiasAlumnos: solo se sabe si hay alguna nota. */
    const hay = clavesMateria.some((clave) => buscarNota(resumen.materias, clave));
    return hay ? "pendiente" : "sin_registro";
  }
  const grupo = Array.isArray(alumnoIds) && alumnoIds.length > 0 ? new Set(alumnoIds) : null;
  const dentro = (lista) => (grupo ? (lista ?? []).filter((id) => grupo.has(id)) : lista ?? []);
  const total = grupo ? grupo.size : Number(resumen.alumnos) || 0;
  const con = dentro(entrada.con).length;
  const completas = dentro(entrada.completas).length;
  if (total > 0 && completas >= total) return "asentadas";
  return con > 0 ? "pendiente" : "sin_registro";
}
