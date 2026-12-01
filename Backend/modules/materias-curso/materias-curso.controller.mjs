import materiasCursoService from "./materias-curso.service.mjs";

/* Controlador HTTP de materias por curso. Autenticacion y permisos: verifyToken +
   required(...) en routes/index.mjs. */

function query(url) {
  return Object.fromEntries(url.searchParams.entries());
}

export function listar({ url }) {
  return materiasCursoService.listar(query(url));
}

export function estado() {
  return materiasCursoService.estado();
}

export function obtener({ params }) {
  return materiasCursoService.obtener(params.materiaCursoId);
}

export function crear({ body, user }) {
  return materiasCursoService.crear(body, user);
}

export function actualizar({ params, body, user }) {
  return materiasCursoService.actualizar(params.materiaCursoId, body, user);
}

export function eliminar({ params, user }) {
  return materiasCursoService.eliminar(params.materiaCursoId, user);
}

export function cargarPlan({ body, user }) {
  return materiasCursoService.cargarPlan(body, user);
}
