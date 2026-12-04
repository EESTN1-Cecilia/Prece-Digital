import aulaService from "./aula.service.mjs";
import driveService from "./drive.service.mjs";

/* Controlador HTTP de Aula Prece (piloto). Autenticacion: verifyToken; acceso:
   requiereAulaPiloto (solo las cuentas de AULA_PILOTO_EMAILS). */

export const misAulas = ({ user }) => aulaService.misAulas(user);
export const crearAulaDePrueba = ({ user, body }) => aulaService.crearAulaDePrueba(user, body);
export const estado = () => aulaService.estado();
export const detalle = ({ user, params }) => aulaService.detalle(user, params.aulaId);
export const personas = ({ user, params }) => aulaService.personas(user, params.aulaId);

export const muro = ({ user, params }) => aulaService.muro(user, params.aulaId);
export const publicar = ({ user, params, body }) => aulaService.publicar(user, params.aulaId, body);
export const editarPublicacion = ({ user, params, body }) => aulaService.editarPublicacion(user, params.aulaId, params.publicacionId, body);
export const ordenarMuro = ({ user, params, body }) => aulaService.ordenarMuro(user, params.aulaId, body);
export const editarEncabezado = ({ user, params, body }) => aulaService.editarEncabezado(user, params.aulaId, body);
export const borrarPublicacion = ({ user, params }) => aulaService.borrarPublicacion(user, params.aulaId, params.publicacionId);

export const trabajos = ({ user, params }) => aulaService.trabajos(user, params.aulaId);
export const crearTrabajo = ({ user, params, body }) => aulaService.crearTrabajo(user, params.aulaId, body);
export const editarTrabajo = ({ user, params, body }) => aulaService.editarTrabajo(user, params.aulaId, params.trabajoId, body);
export const borrarTrabajo = ({ user, params }) => aulaService.borrarTrabajo(user, params.aulaId, params.trabajoId);

export const evaluaciones = ({ user, params }) => aulaService.evaluaciones(user, params.aulaId);
export const crearEvaluacion = ({ user, params, body }) => aulaService.crearEvaluacion(user, params.aulaId, body);
export const detalleEvaluacion = ({ user, params }) => aulaService.detalleEvaluacion(user, params.aulaId, params.evaluacionId);
export const editarEvaluacion = ({ user, params, body }) => aulaService.editarEvaluacion(user, params.aulaId, params.evaluacionId, body);
export const borrarEvaluacion = ({ user, params }) => aulaService.borrarEvaluacion(user, params.aulaId, params.evaluacionId);

export const calificaciones = ({ user, params }) => aulaService.calificaciones(user, params.aulaId);
export const guardarNota = ({ user, params, body }) => aulaService.guardarNota(user, params.aulaId, body);

export const subirArchivo = ({ user, params, body }) => aulaService.subirArchivo(user, params.aulaId, body);
export const descargarArchivo = ({ user, params }) => aulaService.descargarArchivo(user, params.aulaId, params.archivoId);
export const borrarArchivo = ({ user, params }) => aulaService.borrarArchivo(user, params.aulaId, params.archivoId);

export const driveEstado = ({ user }) => driveService.estado(user);
export const driveConectar = ({ user }) => driveService.urlConexion(user);
export const driveCallback = ({ url }) => driveService.callback(url.searchParams);
export const driveDesconectar = ({ user }) => driveService.desconectar(user);
