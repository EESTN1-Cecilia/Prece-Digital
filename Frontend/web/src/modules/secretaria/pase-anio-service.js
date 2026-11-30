import { pedir } from "../../services/http.js";

/* Pase de año y egresados:
     GET  /api/v1/movimientos-cursos/asignados?curso=&division=  alumnos activos del curso
     POST /api/v1/movimientos-cursos/pase-de-anio                 pasar (o egresar desde 7.°)
     GET  /api/v1/egresados                                       tabla de egresados
     GET  /api/v1/egresados/:id                                   ficha con el legajo guardado */
export const PaseAnioService = {
  alumnosDelCurso(curso, division) {
    const query = new URLSearchParams({ curso: String(curso), division: String(division), porPagina: "100" });
    return pedir(`/api/v1/movimientos-cursos/asignados?${query}`, { recurso: "los alumnos del curso" });
  },

  pasarDeAnio({ anio, curso, division, divisionDestino, alumnoIds }) {
    return pedir("/api/v1/movimientos-cursos/pase-de-anio", {
      method: "POST",
      recurso: "el pase de año",
      body: JSON.stringify({ anio, curso, division, divisionDestino, alumnoIds })
    });
  },

  egresados(filtros = {}) {
    const query = new URLSearchParams(Object.entries(filtros).filter(([, valor]) => valor !== undefined && valor !== null && valor !== ""));
    return pedir(`/api/v1/egresados?${query}`, { recurso: "los egresados", crudo: true });
  },

  egresado(id) {
    return pedir(`/api/v1/egresados/${encodeURIComponent(id)}`, { recurso: "la ficha del egresado" });
  }
};
