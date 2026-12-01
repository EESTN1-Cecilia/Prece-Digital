/* Materias por curso: ABM (alta, baja, modificacion y consulta) de las materias
   que se dictan en cada curso/division, con su tipo (aula o taller). En
   produccion todo vive en SQL Server (ver repositorio.mjs). La carga inicial sale
   del plan de estudios (Shared/src/planes-boletin.mjs). */

import repositorio from "./repositorio.mjs";
import { CURSOS_VALIDOS, DIVISIONES_CATALOGO, buscarDivision } from "../students/catalogo.mjs";
import { esMateriaDeTaller, planDelCurso } from "../../../Shared/src/materias-taller.mjs";
import { conflicto, errorDeValidacion, noEncontrado } from "../../utils/api-error.mjs";

const TIPOS = ["aula", "taller"];
const MATERIA_MAX = 120;

function actorDe(user) {
  return user?.id ?? null;
}

function traducirError(error) {
  if (error?.code === "DUPLICADO") return conflicto(error.message);
  if (error?.code === "CURSO_INEXISTENTE") return errorDeValidacion([{ field: "curso", message: error.message }]);
  return error;
}

function leerCurso(origen, errores, { obligatorio = true } = {}) {
  const anioCrudo = origen?.curso ?? origen?.anio;
  const divisionCruda = origen?.division;
  if ((anioCrudo === undefined || anioCrudo === null || anioCrudo === "") && !obligatorio) return { anio: null, division: null };
  const anio = Number(String(anioCrudo ?? "").replace(/\D/g, ""));
  const division = String(divisionCruda ?? "").replace(/\D/g, "");
  if (!CURSOS_VALIDOS.includes(anio)) {
    errores.push({ field: "curso", message: "El año del curso tiene que ser de 1 a 7." });
    return { anio: null, division: null };
  }
  if (!division && !obligatorio) return { anio, division: null };
  if (!buscarDivision(anio, division)) {
    errores.push({ field: "division", message: `La división ${division || "(vacía)"} no existe en ${anio}° año.` });
  }
  return { anio, division };
}

function leerMateria(valor, errores, { obligatoria = true } = {}) {
  if (valor === undefined && !obligatoria) return undefined;
  const materia = String(valor ?? "").trim().replace(/\s+/g, " ");
  if (!materia) errores.push({ field: "materia", message: "Escribí el nombre de la materia." });
  else if (materia.length > MATERIA_MAX) errores.push({ field: "materia", message: `La materia puede tener hasta ${MATERIA_MAX} caracteres.` });
  return materia;
}

function leerTipo(valor, errores) {
  if (valor === undefined || valor === null || valor === "") return undefined;
  const tipo = String(valor).toLowerCase();
  if (!TIPOS.includes(tipo)) errores.push({ field: "tipo", message: "El tipo es aula o taller." });
  return tipo;
}

function leerHoras(valor, errores) {
  if (valor === undefined) return undefined;
  if (valor === null || valor === "") return null;
  const horas = Number(valor);
  if (!Number.isInteger(horas) || horas < 0 || horas > 40) errores.push({ field: "horasSemanales", message: "Las horas semanales van de 0 a 40." });
  return horas;
}

const materiasCursoService = {
  async listar(query) {
    const errores = [];
    const { anio, division } = leerCurso(query, errores, { obligatorio: false });
    if (errores.length) throw errorDeValidacion(errores);
    const [lista, estado] = await Promise.all([repositorio.listar({ anio, division }), repositorio.estado()]);
    return { statusCode: 200, body: { data: lista, total: lista.length, almacenamiento: estado } };
  },

  async obtener(id) {
    const registro = await repositorio.buscar(id);
    if (!registro || !registro.activo) throw noEncontrado("La materia del curso");
    return { statusCode: 200, body: { data: registro } };
  },

  async crear(body, user) {
    const errores = [];
    const { anio, division } = leerCurso(body, errores);
    const materia = leerMateria(body?.materia, errores);
    const tipoPedido = leerTipo(body?.tipo, errores);
    const horasSemanales = leerHoras(body?.horasSemanales, errores);
    if (errores.length) throw errorDeValidacion(errores);
    try {
      const registro = await repositorio.crear({
        anio,
        division,
        materia,
        tipo: tipoPedido ?? (esMateriaDeTaller(anio, materia) ? "taller" : "aula"),
        area: body?.area ? String(body.area).slice(0, 60) : null,
        orden: Number(body?.orden) || 0,
        horasSemanales: horasSemanales ?? null,
        actorId: actorDe(user)
      });
      return { statusCode: 201, body: { data: registro } };
    } catch (error) {
      throw traducirError(error);
    }
  },

  async actualizar(id, body, user) {
    const actual = await repositorio.buscar(id);
    if (!actual || !actual.activo) throw noEncontrado("La materia del curso");
    const errores = [];
    const cambios = {
      materia: leerMateria(body?.materia, errores, { obligatoria: false }),
      tipo: leerTipo(body?.tipo, errores),
      horasSemanales: leerHoras(body?.horasSemanales, errores),
      orden: body?.orden === undefined ? undefined : Number(body.orden) || 0
    };
    if (errores.length) throw errorDeValidacion(errores);
    try {
      return { statusCode: 200, body: { data: await repositorio.actualizar(id, cambios, actorDe(user)) } };
    } catch (error) {
      throw traducirError(error);
    }
  },

  async eliminar(id, user) {
    const actual = await repositorio.buscar(id);
    if (!actual || !actual.activo) throw noEncontrado("La materia del curso");
    await repositorio.desactivar(id, actorDe(user));
    return { statusCode: 200, body: { data: { id: String(id), eliminada: true } } };
  },

  /* Carga las materias del plan de estudios en un curso o en todos. No duplica:
     si la materia ya esta en el curso, la saltea. */
  async cargarPlan(body, user) {
    const errores = [];
    const { anio, division } = leerCurso(body ?? {}, errores, { obligatorio: false });
    if (errores.length) throw errorDeValidacion(errores);
    const cursos = DIVISIONES_CATALOGO.filter((item) => (anio === null || item.anio === anio) && (division === null || item.division === division));
    let creadas = 0;
    let existentes = 0;
    const fallidas = [];

    for (const curso of cursos) {
      const cargadas = new Set((await repositorio.listar({ anio: curso.anio, division: curso.division })).map((item) => item.materia.toUpperCase()));
      for (const item of planDelCurso(curso.anio, curso.orientacion)) {
        if (cargadas.has(item.materia.toUpperCase())) {
          existentes += 1;
          continue;
        }
        try {
          await repositorio.crear({ anio: curso.anio, division: curso.division, materia: item.materia, tipo: item.tipo, area: item.area, orden: item.orden, actorId: actorDe(user) });
          creadas += 1;
        } catch (error) {
          if (error?.code === "DUPLICADO") existentes += 1;
          else fallidas.push({ curso: `${curso.anio}° ${curso.division}`, materia: item.materia, error: error.message });
        }
      }
    }

    const estado = await repositorio.estado();
    return { statusCode: creadas > 0 ? 201 : 200, body: { data: { cursos: cursos.length, creadas, existentes, fallidas, almacenamiento: estado } } };
  },

  async estado() {
    return { statusCode: 200, body: { data: await repositorio.estado() } };
  }
};

export default materiasCursoService;
