import { pedir } from "../../services/http.js";

/* Aula Prece (piloto). En produccion, tablas aula_* de SQL Server.
     GET    /api/v1/aula/aulas                                  mis aulas (una por catedra)
     POST   /api/v1/aula/aulas                                  { anio, division, materia } aula de prueba
     GET    /api/v1/aula/aulas/:aulaId                          detalle
     GET    /api/v1/aula/aulas/:aulaId/personas
     GET|POST /api/v1/aula/aulas/:aulaId/muro                   { tipo, titulo, texto, enlace, fijada, opciones }
     POST   /api/v1/aula/aulas/:aulaId/muro/orden               { ids } orden manual (de arriba hacia abajo)
     PATCH|DELETE /api/v1/aula/aulas/:aulaId/muro/:id           editar: { titulo, texto, enlace, paraFecha, fijada }
     PATCH  /api/v1/aula/aulas/:aulaId/encabezado               { icono, portada, nombre, frase, mostrar }
     GET|POST /api/v1/aula/aulas/:aulaId/trabajos
     PATCH|DELETE /api/v1/aula/aulas/:aulaId/trabajos/:id
     GET|POST /api/v1/aula/aulas/:aulaId/evaluaciones
     GET|PATCH|DELETE /api/v1/aula/aulas/:aulaId/evaluaciones/:id
     GET|PUT /api/v1/aula/aulas/:aulaId/calificaciones          { alumnoId, actividadTipo, actividadId, estado, nota, devolucion }
     POST   /api/v1/aula/aulas/:aulaId/archivos                 { nombre, tipo, dataUrl }  (hasta 5 MB)
     GET|DELETE /api/v1/aula/aulas/:aulaId/archivos/:id
     GET    /api/v1/aula/drive/estado                           { configurado, conectado, googleEmail }
     GET    /api/v1/aula/drive/conectar                         { url } para autorizar en Google
     DELETE /api/v1/aula/drive                                  desconectar el Drive */

const base = (aulaId) => `/api/v1/aula/aulas/${encodeURIComponent(aulaId)}`;
const json = (metodo, datos, recurso) => ({ method: metodo, recurso, body: JSON.stringify(datos) });

export const AulaService = {
  driveEstado: () => pedir("/api/v1/aula/drive/estado", { recurso: "tu Google Drive" }),
  driveConectar: () => pedir("/api/v1/aula/drive/conectar", { recurso: "la conexión con Google Drive" }),
  driveDesconectar: () => pedir("/api/v1/aula/drive", { method: "DELETE", recurso: "tu Google Drive" }),

  /* Cuerpo completo: { data: aulas, cursosParaPrueba: [{ anio, division, curso }] }. */
  misAulas: () => pedir("/api/v1/aula/aulas", { recurso: "tus aulas", crudo: true }),
  crearAulaDePrueba: (datos) => pedir("/api/v1/aula/aulas", json("POST", datos, "el aula de prueba")),
  detalle: (aulaId) => pedir(base(aulaId), { recurso: "el aula" }),
  personas: (aulaId) => pedir(base(aulaId) + "/personas", { recurso: "los alumnos del aula" }),

  muro: (aulaId) => pedir(base(aulaId) + "/muro", { recurso: "el muro" }),
  publicar: (aulaId, datos) => pedir(base(aulaId) + "/muro", json("POST", datos, "la publicación")),
  ordenarMuro: (aulaId, ids) => pedir(base(aulaId) + "/muro/orden", json("POST", { ids }, "el orden del muro")),
  editarEncabezado: (aulaId, cambios) => pedir(base(aulaId) + "/encabezado", json("PATCH", cambios, "el encabezado")),
  editarPublicacion: (aulaId, id, cambios) => pedir(`${base(aulaId)}/muro/${encodeURIComponent(id)}`, json("PATCH", cambios, "la publicación")),
  borrarPublicacion: (aulaId, id) => pedir(`${base(aulaId)}/muro/${encodeURIComponent(id)}`, { method: "DELETE", recurso: "la publicación" }),

  trabajos: (aulaId) => pedir(base(aulaId) + "/trabajos", { recurso: "los trabajos" }),
  crearTrabajo: (aulaId, datos) => pedir(base(aulaId) + "/trabajos", json("POST", datos, "el trabajo")),
  editarTrabajo: (aulaId, id, cambios) => pedir(`${base(aulaId)}/trabajos/${encodeURIComponent(id)}`, json("PATCH", cambios, "el trabajo")),
  borrarTrabajo: (aulaId, id) => pedir(`${base(aulaId)}/trabajos/${encodeURIComponent(id)}`, { method: "DELETE", recurso: "el trabajo" }),

  evaluaciones: (aulaId) => pedir(base(aulaId) + "/evaluaciones", { recurso: "las evaluaciones" }),
  crearEvaluacion: (aulaId, datos) => pedir(base(aulaId) + "/evaluaciones", json("POST", datos, "la evaluación")),
  detalleEvaluacion: (aulaId, id) => pedir(`${base(aulaId)}/evaluaciones/${encodeURIComponent(id)}`, { recurso: "la evaluación" }),
  editarEvaluacion: (aulaId, id, cambios) => pedir(`${base(aulaId)}/evaluaciones/${encodeURIComponent(id)}`, json("PATCH", cambios, "la evaluación")),
  borrarEvaluacion: (aulaId, id) => pedir(`${base(aulaId)}/evaluaciones/${encodeURIComponent(id)}`, { method: "DELETE", recurso: "la evaluación" }),

  calificaciones: (aulaId) => pedir(base(aulaId) + "/calificaciones", { recurso: "las calificaciones" }),
  guardarNota: (aulaId, datos) => pedir(base(aulaId) + "/calificaciones", json("PUT", datos, "la nota")),

  /* Adjuntos: se suben de a uno ({ nombre, tipo, dataUrl }) y se vinculan al publicar con archivoIds. */
  subirArchivo: (aulaId, datos) => pedir(base(aulaId) + "/archivos", { ...json("POST", datos, "el archivo"), tiempoLimite: 120000 }),
  descargarArchivo: (aulaId, id) => pedir(`${base(aulaId)}/archivos/${encodeURIComponent(id)}`, { recurso: "el archivo", tiempoLimite: 120000 }),
  borrarArchivo: (aulaId, id) => pedir(`${base(aulaId)}/archivos/${encodeURIComponent(id)}`, { method: "DELETE", recurso: "el archivo" })
};
