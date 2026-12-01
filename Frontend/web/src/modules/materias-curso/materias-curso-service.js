import { pedir } from "../../services/http.js";

/* Materias por curso (en produccion, tabla relacional dbo.materias_curso de SQL Server).
     GET    /api/v1/materias-curso?curso=&division=
     GET    /api/v1/materias-curso/estado
     POST   /api/v1/materias-curso                     { curso, division, materia, tipo, horasSemanales }
     PATCH  /api/v1/materias-curso/:id                 { tipo, horasSemanales, materia }
     DELETE /api/v1/materias-curso/:id
     POST   /api/v1/materias-curso/cargar-plan         { curso?, division? } */
export const MateriasCursoService = {
  listar({ curso, division } = {}) {
    const query = new URLSearchParams();
    if (curso) query.set("curso", String(curso));
    if (division) query.set("division", String(division));
    return pedir(`/api/v1/materias-curso?${query}`, { recurso: "las materias del curso", crudo: true });
  },

  estado() {
    return pedir("/api/v1/materias-curso/estado", { recurso: "el estado de las materias por curso" });
  },

  crear(datos) {
    return pedir("/api/v1/materias-curso", { method: "POST", recurso: "la materia", body: JSON.stringify(datos) });
  },

  actualizar(id, cambios) {
    return pedir(`/api/v1/materias-curso/${encodeURIComponent(id)}`, { method: "PATCH", recurso: "la materia", body: JSON.stringify(cambios) });
  },

  eliminar(id) {
    return pedir(`/api/v1/materias-curso/${encodeURIComponent(id)}`, { method: "DELETE", recurso: "la materia" });
  },

  cargarPlan(alcance = {}) {
    return pedir("/api/v1/materias-curso/cargar-plan", { method: "POST", recurso: "el plan de estudios", body: JSON.stringify(alcance) });
  }
};
