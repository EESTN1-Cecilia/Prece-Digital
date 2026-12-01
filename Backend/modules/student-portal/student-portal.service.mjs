import planillasRepository from "../attendance/planillas.repository.mjs";
/* Portal del alumno: arma lo que ve el alumno autenticado a partir de los
   registros oficiales (ver student-portal.repository.mjs).

   Reglas que se respetan en todo el archivo:
   - Nada se inventa ni se completa: si un dato no esta registrado se informa
     como "sin registro" (null), nunca con un numero de ejemplo.
   - Las calificaciones no se recalculan: se muestra lo que cargo el docente y
     se clasifica con la escala vigente del modulo de calificaciones.
   - Una nota inferior a 6 en el ciclo actual NO es una previa: las previas son
     solo las situaciones academicas de tipo "pendiente" de ciclos anteriores.
   - Las llegadas tarde y los retiros anticipados no se suman como ausentes.

   Las funciones `armar*` son puras (reciben los registros ya leidos) para que
   la verificacion integral las reutilice sobre todo el padron sin repetir
   consultas por alumno. */

import studentPortalRepository from "./repositorio.mjs";
import {
  ESTADOS_CALIFICACION,
  JUSTIFICACIONES,
  PERIODOS_BOLETIN,
  REGLA_COMPUTO_ASISTENCIA,
  TIPOS_ASISTENCIA,
  cicloLectivoActual,
  clasificarValor,
  etiquetaEstado,
  ultimaCalificacion
} from "./catalogo.mjs";
import { columnaBoletin, esIntensificacion, interpretarValor } from "../grades/catalogo.mjs";
import { PLANES_BOLETIN, claveMateria } from "../../../Shared/src/planes-boletin.mjs";
import { ESTADOS_MATERIA, TIPOS_SITUACION } from "../academic-records/catalogo.mjs";
import { errorDeValidacion } from "../../utils/api-error.mjs";

const collator = new Intl.Collator("es", { sensitivity: "base" });

/* ---------------- Referencias legibles ------------------------------------ */

function nombreMateria(materiaId) {
  return studentPortalRepository.materia(materiaId)?.nombre ?? materiaId;
}

function nombreDocente(docenteId) {
  const docente = studentPortalRepository.docente(docenteId);
  return docente ? `${docente.apellido}, ${docente.nombre}` : null;
}

/* "1ra" -> "1", "4ta" -> "4": las divisiones de la estructura academica usan
   ordinales y las del legajo numeros. */
export function numeroDeDivision(nombre) {
  const coincidencia = String(nombre ?? "").match(/\d+/);
  return coincidencia ? coincidencia[0] : null;
}

/* Curso y division a partir de los ids de la estructura academica. */
function ubicacionDesdeEstructura(cursoId, divisionId) {
  const division = studentPortalRepository.division(divisionId);
  const curso = studentPortalRepository.curso(cursoId ?? division?.cursoId);

  if (!curso && !division) {
    return null;
  }

  return {
    curso: curso?.anio ?? null,
    division: division ? numeroDeDivision(division.nombre) : null
  };
}

function etiquetaUbicacion(ubicacion) {
  if (!ubicacion?.curso) return null;
  return ubicacion.division ? `${ubicacion.curso}° ${ubicacion.division}°` : `${ubicacion.curso}°`;
}

function etiquetaEstadoMateria(estado) {
  return ESTADOS_MATERIA.find((item) => item.valor === estado)?.descripcion ?? estado;
}

const ETIQUETA_SITUACION = {
  en_curso: "En curso",
  regular: "Regular",
  aprobada: "Aprobada",
  desaprobada: "Desaprobada",
  libre: "Libre"
};

const ETIQUETA_TIPO = Object.fromEntries(TIPOS_SITUACION.map((tipo) => [tipo.valor, tipo.valor.charAt(0).toUpperCase() + tipo.valor.slice(1)]));

/* ---------------- Asistencia ---------------------------------------------- */

const TIPO_DESDE_REGISTRO = {
  ausente: TIPOS_ASISTENCIA.ausente.valor,
  media_falta: TIPOS_ASISTENCIA.parcial.valor,
  tarde: TIPOS_ASISTENCIA.tarde.valor
};

/* Une los dos registros de asistencia del backend sin contar dos veces el
   mismo dia:
     - inasistencias: jornada completa, con el circuito de justificacion
       (es la fuente que ya usa el boletin);
     - attendance-alerts: registro por tipo (ausente, tarde, media falta).
   Si el mismo dia aparece en ambos, vale el de inasistencias y la diferencia
   se devuelve en `conflictos` para que la revise preceptoria. */
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/* Codigo de planilla de un registro del detalle (para meses sin planilla oficial). */
function codigoDeRegistro(item) {
  if (item.tipo === TIPOS_ASISTENCIA.tarde.valor) return "T";
  if (item.tipo === TIPOS_ASISTENCIA.parcial.valor) return "AT";
  return item.justificacion === "justificada" ? "J" : "A";
}

/* Asistencia mes a mes, dia por dia, como la planilla del preceptor: P, A, J, T y AT.
   Los meses con planilla oficial muestran todas sus marcas (presentes incluidos);
   los otros, solo los registros cargados. */
function armarCalendario(marcas, detalle) {
  const meses = new Map();
  const mesDe = (fecha) => String(fecha).slice(0, 7);
  const asegurar = (clave, conPlanilla) => {
    if (!meses.has(clave)) {
      const [anio, mes] = clave.split("-").map(Number);
      meses.set(clave, { mes: clave, etiqueta: `${MESES[mes - 1]} ${anio}`, conPlanilla, dias: new Map() });
    }
    return meses.get(clave);
  };

  for (const marca of marcas) {
    asegurar(mesDe(marca.fecha), true).dias.set(marca.fecha, marca.codigo);
  }
  for (const item of detalle) {
    const mes = asegurar(mesDe(item.fecha), false);
    if (!mes.conPlanilla && !mes.dias.has(item.fecha)) mes.dias.set(item.fecha, codigoDeRegistro(item));
  }

  return [...meses.values()]
    .sort((a, b) => (a.mes < b.mes ? 1 : -1))
    .map((mes) => {
      const dias = [...mes.dias.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([fecha, codigo]) => ({ fecha, dia: Number(fecha.slice(8, 10)), codigo }));
      const resumen = { P: 0, A: 0, J: 0, T: 0, AT: 0 };
      for (const { codigo } of dias) resumen[codigo] = (resumen[codigo] ?? 0) + 1;
      return { mes: mes.mes, etiqueta: mes.etiqueta, conPlanilla: mes.conPlanilla, dias, resumen };
    });
}

export function armarAsistencias(alumno, { inasistencias = [], registros = [], marcas = [] }, { anio } = {}) {
  const porFecha = new Map();
  const conflictos = [];

  for (const registro of inasistencias) {
    if (anio && registro.anio !== anio) continue;

    porFecha.set(registro.fecha, {
      fecha: registro.fecha,
      anio: registro.anio,
      cuatrimestre: registro.cuatrimestre ?? null,
      tipo: TIPOS_ASISTENCIA.ausente.valor,
      justificacion: registro.estadoJustificacion,
      motivo: registro.motivo ?? null,
      curso: registro.curso ?? alumno.curso,
      division: registro.division ?? alumno.division,
      origen: "inasistencias"
    });
  }

  for (const registro of registros) {
    const anioRegistro = Number(String(registro.fecha).slice(0, 4));
    if (anio && anioRegistro !== anio) continue;

    const tipo = TIPO_DESDE_REGISTRO[registro.tipo] ?? TIPOS_ASISTENCIA.ausente.valor;
    const justificacion = registro.justificada ? "justificada" : "no_justificada";
    const existente = porFecha.get(registro.fecha);

    if (existente) {
      if (existente.tipo !== tipo || (existente.justificacion !== justificacion && existente.justificacion !== "pendiente")) {
        conflictos.push({
          fecha: registro.fecha,
          inasistencias: { tipo: existente.tipo, justificacion: existente.justificacion },
          registroAsistencia: { tipo, justificacion }
        });
      }
      continue;
    }

    porFecha.set(registro.fecha, {
      fecha: registro.fecha,
      anio: anioRegistro,
      cuatrimestre: null,
      tipo,
      justificacion,
      motivo: registro.motivo ?? null,
      curso: alumno.curso,
      division: alumno.division,
      origen: "asistencia"
    });
  }

  const detalle = [...porFecha.values()]
    .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
    .map((item) => ({
      fecha: item.fecha,
      anio: item.anio,
      cuatrimestre: item.cuatrimestre,
      tipo: item.tipo,
      tipoEtiqueta: Object.values(TIPOS_ASISTENCIA).find((tipo) => tipo.valor === item.tipo)?.etiqueta ?? item.tipo,
      justificacion: item.justificacion,
      justificacionEtiqueta: JUSTIFICACIONES[item.justificacion] ?? item.justificacion,
      motivo: item.motivo,
      curso: item.curso,
      division: item.division
    }));

  const vacio = () => ({ total: 0, justificadas: 0, injustificadas: 0, pendientes: 0 });
  const porTipo = {
    [TIPOS_ASISTENCIA.ausente.valor]: vacio(),
    [TIPOS_ASISTENCIA.parcial.valor]: vacio(),
    [TIPOS_ASISTENCIA.tarde.valor]: vacio()
  };

  for (const item of detalle) {
    const grupo = porTipo[item.tipo];
    grupo.total += 1;
    if (item.justificacion === "justificada") grupo.justificadas += 1;
    else if (item.justificacion === "pendiente") grupo.pendientes += 1;
    else grupo.injustificadas += 1;
  }

  const ausentes = porTipo[TIPOS_ASISTENCIA.ausente.valor];
  const marcasDelAnio = marcas.filter((marca) => !anio || Number(String(marca.fecha).slice(0, 4)) === anio);

  return {
    totales: {
      ausentes: ausentes.total,
      ausentesJustificados: ausentes.justificadas,
      ausentesInjustificados: ausentes.injustificadas,
      ausentesPendientes: ausentes.pendientes,
      ausentesParciales: porTipo[TIPOS_ASISTENCIA.parcial.valor].total,
      /* Faltas que computan: cada ausente completo vale 1 y cada media falta (AT
         o retiro) 0,5. Las llegadas tarde se informan aparte. */
      faltasComputadas: ausentes.total + porTipo[TIPOS_ASISTENCIA.parcial.valor].total * 0.5,
      llegadasTarde: porTipo[TIPOS_ASISTENCIA.tarde.valor].total,
      /* El backend solo registra ausencias, tardes y retiros: no hay registro de
         presentes del que contar, asi que no se informa un numero estimado. */
      /* Presentes: los dias marcados con P en la planilla oficial del preceptor. */
      presentes: marcasDelAnio.length > 0 ? marcasDelAnio.filter((marca) => marca.codigo === "P").length : null,
      presentesDisponible: marcasDelAnio.length > 0
    },
    porTipo,
    detalle,
    calendario: armarCalendario(marcasDelAnio, detalle),
    conflictos
  };
}

/* ---------------- Calificaciones ------------------------------------------ */

function vistaCalificacion(calificacion) {
  const info = interpretarValor(calificacion.valor);

  return {
    id: calificacion.id,
    fecha: calificacion.fecha,
    tipoEvaluacion: calificacion.tipoEvaluacion,
    valor: calificacion.valor,
    nota: info?.nota ?? null,
    concepto: info?.concepto ?? null,
    estado: clasificarValor(calificacion.valor, { intensificacion: esIntensificacion(calificacion) }),
    docente: nombreDocente(calificacion.docenteId),
    observaciones: calificacion.observaciones ?? null
  };
}

function docenteDeMateria(materiaId, calificaciones, { anio, asignaciones = [] }) {
  const conDocente = ultimaCalificacion(calificaciones.filter((calificacion) => calificacion.docenteId));

  if (conDocente) {
    return nombreDocente(conDocente.docenteId);
  }

  const asignacion = asignaciones.find((item) => item.materiaId === materiaId && item.anio === anio);
  return asignacion ? nombreDocente(asignacion.docenteId) : null;
}

/* Matricula vigente del alumno en la estructura academica (division activa
   cuyo curso y numero coinciden con el legajo). */
export function matriculaVigente(alumno, matriculas) {
  for (const matricula of matriculas) {
    if (matricula.isActive === false) continue;
    const division = studentPortalRepository.division(matricula.divisionId);
    const curso = studentPortalRepository.curso(division?.cursoId);

    if (curso?.anio === alumno.curso && numeroDeDivision(division?.nombre) === String(alumno.division)) {
      return { matricula, division, curso };
    }
  }

  return null;
}

/* Agrupa las calificaciones de un ciclo por materia y periodo. El resultado del
   periodo es la ULTIMA calificacion registrada (un recuperatorio posterior
   reemplaza a la nota que recupera). No se promedia ni se redondea. */
export function armarCalificaciones(alumno, { calificaciones = [], situaciones = [], materiasCurriculares = [], asignaciones = [] }, { anio } = {}) {
  const delCiclo = calificaciones.filter((calificacion) => calificacion.anio === anio);
  const porMateria = new Map();

  const asegurar = (materiaId) => {
    if (!porMateria.has(materiaId)) porMateria.set(materiaId, []);
    return porMateria.get(materiaId);
  };

  for (const calificacion of delCiclo) asegurar(calificacion.materiaId).push(calificacion);
  for (const materiaId of materiasCurriculares) asegurar(materiaId);
  for (const situacion of situaciones) {
    if (situacion.anio === anio && situacion.tipo !== "pendiente") asegurar(situacion.materiaId);
  }

  const materias = [...porMateria.entries()].map(([materiaId, lista]) => {
    const periodos = {};

    for (const periodo of PERIODOS_BOLETIN) {
      const columna = periodo.clave === "final" ? "anual" : periodo.clave;
      const delPeriodo = lista.filter((calificacion) => columnaBoletin(calificacion) === columna);
      const resultado = ultimaCalificacion(delPeriodo);

      periodos[periodo.clave] = {
        etiqueta: periodo.etiqueta,
        grupo: periodo.grupo,
        resultado: resultado ? vistaCalificacion(resultado) : null,
        evaluaciones: delPeriodo.sort((a, b) => (a.fecha < b.fecha ? -1 : 1)).map(vistaCalificacion)
      };
    }

    /* Final: la registrada como anual; si no, febrero, despues diciembre y si no
       el promedio de los dos cuatrimestres (el 1ro reemplazado por su
       intensificacion cuando la tiene). */
    if (!periodos.final.resultado) periodos.final.resultado = periodos.febrero.resultado ?? periodos.diciembre.resultado ?? promedioAnual(periodos);

    const vigente = periodos.final.resultado ?? periodos.c2.resultado ?? periodos.i1.resultado ?? periodos.c1.resultado ?? null;

    const situacion = situaciones
      .filter((item) => item.materiaId === materiaId && item.anio === anio && item.tipo !== "pendiente")
      .sort((a, b) => String(b.actualizadoEn).localeCompare(String(a.actualizadoEn)))[0] ?? null;

    const resultados = Object.values(periodos).map((periodo) => periodo.resultado).filter(Boolean);

    return {
      materiaId,
      materia: nombreMateria(materiaId),
      docente: docenteDeMateria(materiaId, lista, { anio, asignaciones }),
      periodos,
      calificacionFinal: periodos.final.resultado,
      estadoActual: vigente ? vigente.estado : ESTADOS_CALIFICACION.sinCalificacion.valor,
      estadoActualEtiqueta: etiquetaEstado(vigente ? vigente.estado : ESTADOS_CALIFICACION.sinCalificacion.valor),
      /* TEP: valoracion TEP cargada o materia desaprobada hoy (6 o menos sin aprobar todavia). */
      tieneTep: resultados.some((resultado) => resultado.estado === ESTADOS_CALIFICACION.tep.valor)
        || vigente?.estado === ESTADOS_CALIFICACION.debajoDe6.valor,
      tieneDebajoDe6: resultados.some((resultado) => resultado.estado === ESTADOS_CALIFICACION.debajoDe6.valor),
      situacionOficial: situacion
        ? {
            tipo: situacion.tipo,
            tipoEtiqueta: ETIQUETA_TIPO[situacion.tipo] ?? situacion.tipo,
            estado: situacion.estado,
            estadoEtiqueta: ETIQUETA_SITUACION[situacion.estado] ?? situacion.estado,
            descripcion: etiquetaEstadoMateria(situacion.estado)
          }
        : null
    };
  });

  materias.sort((a, b) => collator.compare(a.materia, b.materia));

  return {
    materias,
    totales: {
      materias: materias.length,
      conTep: materias.filter((materia) => materia.tieneTep).length,
      debajoDe6: materias.filter((materia) => materia.tieneDebajoDe6).length,
      desaprobadas: contarMaterias(materias).desaprobadas,
      aprobadasEtapa: contarMaterias(materias).aprobadas,
      etapaDesaprobadas: contarMaterias(materias).etapa
    }
  };
}

/* Materias aprobadas y desaprobadas segun la etapa del ciclo. Solo cuentan las
   notas numericas (los conceptos TEA/TEP/TED no suman): con 7 o mas aprueba y con
   menos desaprueba; en diciembre y febrero aprueba con 4 o mas. El conteo se
   reinicia en cada etapa:
     - 1er cuatrimestre: la nota del 1er cuatrimestre;
     - 2do cuatrimestre (desde agosto o apenas hay alguna nota del 2do): la nota
       del 2do; las materias sin nota del 2do todavia no cuentan;
     - nota final: si la materia ya tiene febrero, diciembre o calificacion anual
       numerica, cuenta esa. */
const APRUEBA_CON = 7;
const APRUEBA_INTENSIFICACION = 4;

function evaluarNota(resultado, umbral) {
  if (typeof resultado?.nota !== "number") return null;
  return resultado.nota >= umbral ? "aprobada" : "desaprobada";
}

export function contarMaterias(materias, { fecha = new Date() } = {}) {
  const hayNotasDelSegundo = materias.some((materia) => typeof materia.periodos?.c2?.resultado?.nota === "number");
  const etapa = hayNotasDelSegundo || fecha.getMonth() >= 7 ? "c2" : "c1";
  let aprobadas = 0;
  let desaprobadas = 0;

  for (const materia of materias) {
    const p = materia.periodos ?? {};
    const finalCargado = p.final?.resultado && p.final.resultado.tipoEvaluacion !== "promedio_anual" ? p.final.resultado : null;
    const estado =
      evaluarNota(p.febrero?.resultado, APRUEBA_INTENSIFICACION) ??
      evaluarNota(p.diciembre?.resultado, APRUEBA_INTENSIFICACION) ??
      evaluarNota(finalCargado, APRUEBA_CON) ??
      evaluarNota(p[etapa]?.resultado, APRUEBA_CON);
    if (estado === "aprobada") aprobadas += 1;
    if (estado === "desaprobada") desaprobadas += 1;
  }
  return { aprobadas, desaprobadas, etapa: etapa === "c1" ? "1er cuatrimestre" : "2do cuatrimestre" };
}

export function contarDesaprobadas(materias, opciones) {
  const { desaprobadas, etapa } = contarMaterias(materias, opciones);
  return { total: desaprobadas, etapa };
}

function promedioAnual(periodos) {
  const primero = periodos.i1.resultado ?? periodos.c1.resultado;
  const segundo = periodos.c2.resultado;
  if (typeof primero?.nota !== "number" || typeof segundo?.nota !== "number") return null;
  const nota = Math.round(((primero.nota + segundo.nota) / 2) * 100) / 100;
  return {
    id: null,
    fecha: segundo.fecha,
    tipoEvaluacion: "promedio_anual",
    valor: String(nota),
    nota,
    concepto: null,
    estado: clasificarValor(nota),
    docente: segundo.docente ?? primero.docente ?? null,
    observaciones: null
  };
}

/* Boletin del curso: TODAS las materias del plan del alumno ya preparadas (vacias
   si todavia no tienen nota) en el orden del formulario oficial; las materias con
   nota que no figuran en el plan van al final. */
function materiasPreparadas(materias, ubicacion, orientacion) {
  const plan = PLANES_BOLETIN[Number(ubicacion?.curso)];
  if (!plan) return materias;
  const esInformatica = String(orientacion ?? "").toUpperCase().includes("INFORM");
  const taller = plan.tcoEspecifica ?? plan.orientaciones?.[esInformatica ? "informatica" : "programacion"] ?? [];
  const nombres = [...(plan.formacionGeneral ?? []), ...taller];
  const libres = [...materias];
  const ordenadas = nombres.map((nombre) => {
    const indice = libres.findIndex((materia) => claveMateria(materia.materia) === claveMateria(nombre));
    if (indice >= 0) return { ...libres.splice(indice, 1)[0], materia: nombre };
    return materiaVacia(nombre);
  });
  return [...ordenadas, ...libres];
}

function materiaVacia(nombre) {
  return {
    materiaId: `plan:${claveMateria(nombre)}`,
    materia: nombre,
    docente: null,
    periodos: Object.fromEntries(PERIODOS_BOLETIN.map((periodo) => [periodo.clave, { etiqueta: periodo.etiqueta, grupo: periodo.grupo, resultado: null, evaluaciones: [] }])),
    calificacionFinal: null,
    estadoActual: ESTADOS_CALIFICACION.sinCalificacion.valor,
    estadoActualEtiqueta: etiquetaEstado(ESTADOS_CALIFICACION.sinCalificacion.valor),
    tieneTep: false,
    tieneDebajoDe6: false,
    situacionOficial: null
  };
}

/* ---------------- Previas -------------------------------------------------- */

function cursoDeOrigen(alumno, situacion, calificaciones, movimientos) {
  const delAnio = calificaciones.filter((calificacion) => calificacion.anio === situacion.anio);
  const referencia = delAnio.find((calificacion) => calificacion.materiaId === situacion.materiaId) ?? delAnio[0];

  if (referencia) {
    const ubicacion = ubicacionDesdeEstructura(referencia.cursoId, referencia.divisionId);
    if (ubicacion?.curso) return { ...ubicacion, fuente: "calificaciones" };
  }

  /* Promocion registrada al ciclo siguiente: la ubicacion anterior es el curso de origen. */
  /* El primer movimiento posterior a ese ciclo guarda donde estaba el alumno durante el ciclo. */
  const promocion = movimientos
    .filter((movimiento) => Number(String(movimiento.fecha ?? movimiento.anio).slice(0, 4)) > situacion.anio)
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))[0];

  if (promocion) {
    return { curso: promocion.cursoAnterior, division: String(promocion.divisionAnterior), fuente: "movimientos" };
  }

  return null;
}

function instanciasDe(situacion) {
  return (situacion.historial ?? [])
    .map((entrada) => ({
      fecha: entrada.fecha ?? entrada.momento ?? null,
      estado: entrada.estado ?? null,
      estadoEtiqueta: ETIQUETA_SITUACION[entrada.estado] ?? entrada.estado ?? null,
      periodo: entrada.etiqueta ?? (entrada.anio ? String(entrada.anio) : null),
      observaciones: entrada.observaciones ?? null
    }))
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
}

/* Previas = situaciones de tipo "pendiente" de ciclos anteriores. Dejan de
   figurar como pendientes cuando el registro oficial pasa a "aprobada". */
export function armarPrevias(alumno, { situaciones = [], calificaciones = [], movimientos = [] }, { cicloActual }) {
  const previas = situaciones
    .filter((situacion) => situacion.tipo === "pendiente" && situacion.anio < cicloActual)
    .map((situacion) => {
      const instancias = instanciasDe(situacion);
      const aprobada = situacion.estado === "aprobada";
      const fechas = instancias.map((instancia) => instancia.fecha).filter(Boolean);

      /* El ultimo cambio de estado del registro tambien es una instancia de
         evaluacion cuando dejo la materia aprobada o desaprobada. */
      if (["aprobada", "desaprobada", "libre"].includes(situacion.estado) && situacion.actualizadoEn) {
        fechas.push(situacion.actualizadoEn);
      }

      const origen = cursoDeOrigen(alumno, situacion, calificaciones, movimientos);

      return {
        id: situacion.id,
        materiaId: situacion.materiaId,
        materia: nombreMateria(situacion.materiaId),
        anioCursada: situacion.anio,
        cursoOrigen: origen ? { curso: origen.curso, division: origen.division, etiqueta: etiquetaUbicacion(origen) } : null,
        estado: aprobada ? "aprobada" : "pendiente",
        estadoEtiqueta: aprobada ? "Aprobada" : "Pendiente de aprobación",
        estadoMateria: situacion.estado,
        estadoMateriaEtiqueta: ETIQUETA_SITUACION[situacion.estado] ?? situacion.estado,
        fechaUltimaInstancia: fechas.sort().at(-1)?.slice(0, 10) ?? null,
        instancias,
        observaciones: situacion.observaciones ?? null
      };
    })
    .sort((a, b) => a.anioCursada - b.anioCursada || collator.compare(a.materia, b.materia));

  return {
    pendientes: previas.filter((previa) => previa.estado === "pendiente"),
    aprobadas: previas.filter((previa) => previa.estado === "aprobada")
  };
}

/* ---------------- Datos del alumno ----------------------------------------- */

function datosPersonales(alumno, cicloLectivo, taller = null) {
  return {
    nombre: alumno.nombre,
    apellido: alumno.apellido,
    nombreCompleto: `${alumno.apellido}, ${alumno.nombre}`,
    dni: alumno.dni,
    curso: alumno.curso,
    division: alumno.division,
    cursoDivision: etiquetaUbicacion({ curso: alumno.curso, division: alumno.division }),
    turno: alumno.turno ?? null,
    orientacion: alumno.orientacion ?? null,
    condicion: alumno.condicion ?? null,
    cicloLectivo,
    grupoTaller: alumno.tallerId || alumno.grupoTaller
      ? { tallerId: alumno.tallerId ?? null, taller: taller?.name ?? null, grupo: alumno.grupoTaller ?? null }
      : null
  };
}

/* Materias de la division donde esta matriculado el alumno (estructura curricular). */
export function materiasCurriculares(alumno, matriculas, relacionesMateria) {
  const vigente = matriculaVigente(alumno, matriculas);

  if (!vigente) {
    return { ids: [], cursoId: null, divisionId: null };
  }

  const ids = [
    ...(relacionesMateria.get(`division:${vigente.division.id}`) ?? []),
    ...(relacionesMateria.get(`curso:${vigente.curso.id}`) ?? [])
  ];

  return { ids: [...new Set(ids)], cursoId: vigente.curso.id, divisionId: vigente.division.id };
}

/* Todo lo que el portal necesita de un alumno, leido en paralelo una sola vez
   por pedido. */
async function fuentesDe(alumno) {
  const [calificaciones, situaciones, movimientos, matriculas, relaciones, taller] = await Promise.all([
    studentPortalRepository.calificacionesDe(alumno.id),
    studentPortalRepository.situacionesDe(alumno.id),
    studentPortalRepository.movimientosDe(alumno.id),
    studentPortalRepository.matriculasDe(alumno.id),
    studentPortalRepository.relacionesMateria(),
    studentPortalRepository.taller(alumno.tallerId)
  ]);

  /* Asistencia: UNICAMENTE la planilla oficial de Preceptoria (la del curso, sin
     materia). Presentes, ausentes, justificados, tardes y retiros salen de ahi y de
     ningun otro registro, asi el alumno ve exactamente lo que cargo su preceptor. */
  const inasistencias = [];
  const registros = planillasRepository.registrosOficiales(alumno.id);
  const marcas = planillasRepository.marcasOficiales(alumno.id);

  const curricular = materiasCurriculares(alumno, matriculas, relaciones);
  const asignaciones = curricular.divisionId
    ? await studentPortalRepository.asignacionesDeDivision({ cursoId: curricular.cursoId, divisionId: curricular.divisionId })
    : [];

  return { calificaciones, situaciones, inasistencias, registros, marcas, movimientos, matriculas, curricular, asignaciones, taller };
}

function aniosConRegistros(fuentes, cicloActual) {
  const anios = new Set([cicloActual]);
  for (const calificacion of fuentes.calificaciones) anios.add(calificacion.anio);
  for (const situacion of fuentes.situaciones) if (situacion.tipo !== "pendiente") anios.add(situacion.anio);
  return [...anios].filter((anio) => anio <= cicloActual).sort((a, b) => b - a);
}

function leerAnio(query, cicloActual) {
  if (query?.anio === undefined || query.anio === "") {
    return cicloActual;
  }

  const anio = Number(query.anio);

  if (!Number.isInteger(anio) || anio < 1990 || anio > cicloActual) {
    throw errorDeValidacion([{ field: "anio", message: "El ciclo lectivo solicitado no es válido." }]);
  }

  return anio;
}

/* Calcula el resumen del panel con las MISMAS funciones que cada seccion: el
   numero de una tarjeta siempre coincide con el detalle de su seccion. */
export function armarResumen(alumno, fuentes, { cicloActual }) {
  const asistencias = armarAsistencias(alumno, fuentes, { anio: cicloActual });
  const calificaciones = armarCalificaciones(alumno, { ...fuentes, materiasCurriculares: fuentes.curricular?.ids ?? [] }, { anio: cicloActual });
  const previas = armarPrevias(alumno, fuentes, { cicloActual });

  return {
    ausentes: asistencias.totales.ausentes,
    materiasConTep: calificaciones.totales.conTep,
    materiasDesaprobadas: calificaciones.totales.desaprobadas,
    etapaDesaprobadas: calificaciones.totales.etapaDesaprobadas,
    materiasDebajoDe6: calificaciones.totales.debajoDe6,
    /* Solo notas numericas: 7 o mas (4 o mas en diciembre y febrero), por etapa. */
    materiasAprobadas: calificaciones.totales.aprobadasEtapa,
    previasPendientes: previas.pendientes.length
  };
}

/* ---------------- Servicio ------------------------------------------------- */

export const studentPortalService = {
  async perfil(alumno) {
    const cicloActual = cicloLectivoActual();
    const fuentes = await fuentesDe(alumno);

    return {
      datosPersonales: datosPersonales(alumno, cicloActual, fuentes.taller),
      resumen: armarResumen(alumno, fuentes, { cicloActual })
    };
  },

  async boletin(alumno, query = {}) {
    const cicloActual = cicloLectivoActual();
    const fuentes = await fuentesDe(alumno);
    const disponibles = aniosConRegistros(fuentes, cicloActual);
    const anio = leerAnio(query, cicloActual);
    const esActual = anio === cicloActual;

    /* Curso del ciclo consultado: el actual sale del legajo; uno anterior, de
       las calificaciones de ese anio. */
    let ubicacion = { curso: alumno.curso, division: alumno.division };
    if (!esActual) {
      const referencia = fuentes.calificaciones.find((calificacion) => calificacion.anio === anio);
      ubicacion = referencia ? ubicacionDesdeEstructura(referencia.cursoId, referencia.divisionId) : null;
    }

    const calificaciones = armarCalificaciones(alumno, { ...fuentes, materiasCurriculares: esActual ? fuentes.curricular.ids : [] }, { anio });
    const asistencias = armarAsistencias(alumno, fuentes, { anio });
    const previas = armarPrevias(alumno, fuentes, { cicloActual });

    return {
      alumno: {
        ...datosPersonales(alumno, anio, fuentes.taller),
        curso: ubicacion?.curso ?? null,
        division: ubicacion?.division ?? null,
        cursoDivision: etiquetaUbicacion(ubicacion)
      },
      cicloLectivo: anio,
      cicloActual,
      aniosDisponibles: disponibles,
      periodos: PERIODOS_BOLETIN.map(({ clave, etiqueta, grupo }) => ({ clave, etiqueta, grupo })),
      materias: materiasPreparadas(calificaciones.materias, ubicacion, alumno.orientacion),
      totales: calificaciones.totales,
      inasistencias: {
        ausentes: asistencias.totales.ausentes,
        ausentesJustificados: asistencias.totales.ausentesJustificados,
        ausentesInjustificados: asistencias.totales.ausentesInjustificados,
        llegadasTarde: asistencias.totales.llegadasTarde,
        ausentesParciales: asistencias.totales.ausentesParciales
      },
      materiasPendientes: previas.pendientes,
      criterio: "Cada columna muestra la última calificación registrada por el docente. Se aprueba con 7; en la intensificación (diciembre y febrero) con 4. El final es febrero, si no diciembre, y si no el promedio de los dos cuatrimestres."
    };
  },

  async asistencias(alumno, query = {}) {
    const cicloActual = cicloLectivoActual();
    const fuentes = await fuentesDe(alumno);
    const anios = new Set([cicloActual]);
    for (const registro of fuentes.inasistencias) anios.add(registro.anio);
    for (const registro of fuentes.registros) anios.add(Number(String(registro.fecha).slice(0, 4)));
    for (const marca of fuentes.marcas ?? []) anios.add(Number(String(marca.fecha).slice(0, 4)));
    const disponibles = [...anios].filter((anio) => anio <= cicloActual).sort((a, b) => b - a);
    const anio = leerAnio(query, cicloActual);
    const resultado = armarAsistencias(alumno, fuentes, { anio });

    return {
      cicloLectivo: anio,
      aniosDisponibles: disponibles,
      curso: alumno.curso,
      division: alumno.division,
      cursoDivision: etiquetaUbicacion(alumno),
      totales: resultado.totales,
      porTipo: resultado.porTipo,
      detalle: resultado.detalle,
      calendario: resultado.calendario,
      reglaComputo: REGLA_COMPUTO_ASISTENCIA
    };
  },

  async situacionAcademica(alumno) {
    const cicloActual = cicloLectivoActual();
    const fuentes = await fuentesDe(alumno);
    const calificaciones = armarCalificaciones(alumno, { ...fuentes, materiasCurriculares: fuentes.curricular.ids }, { anio: cicloActual });
    const previas = armarPrevias(alumno, fuentes, { cicloActual });

    const filas = [];

    for (const materia of calificaciones.materias) {
      for (const periodo of PERIODOS_BOLETIN) {
        const resultado = materia.periodos[periodo.clave].resultado;
        if (!resultado) continue;

        filas.push({
          materiaId: materia.materiaId,
          materia: materia.materia,
          docente: resultado.docente ?? materia.docente,
          periodo: `${periodo.etiqueta} ${cicloActual}`,
          calificacion: resultado.valor,
          estado: resultado.estado,
          estadoEtiqueta: etiquetaEstado(resultado.estado),
          fecha: resultado.fecha
        });
      }
    }

    for (const previa of previas.pendientes) {
      filas.push({
        materiaId: previa.materiaId,
        materia: previa.materia,
        docente: null,
        periodo: `Ciclo ${previa.anioCursada}${previa.cursoOrigen?.etiqueta ? ` (${previa.cursoOrigen.etiqueta})` : ""}`,
        calificacion: null,
        estado: ESTADOS_CALIFICACION.pendiente.valor,
        estadoEtiqueta: ESTADOS_CALIFICACION.pendiente.etiqueta,
        fecha: previa.fechaUltimaInstancia
      });
    }

    return {
      cicloLectivo: cicloActual,
      filas,
      totales: {
        conTep: calificaciones.totales.conTep,
        debajoDe6: calificaciones.totales.debajoDe6,
        desaprobadas: calificaciones.totales.desaprobadas,
        etapaDesaprobadas: calificaciones.totales.etapaDesaprobadas,
        pendientes: previas.pendientes.length,
        aprobadas: filas.filter((fila) => fila.estado === ESTADOS_CALIFICACION.aprobada.valor).length
      },
      materiasSinCalificacion: calificaciones.materias
        .filter((materia) => materia.estadoActual === ESTADOS_CALIFICACION.sinCalificacion.valor)
        .map((materia) => ({ materiaId: materia.materiaId, materia: materia.materia, docente: materia.docente })),
      estados: Object.values(ESTADOS_CALIFICACION),
      aclaracion: "Una nota inferior a 6 durante el ciclo lectivo no es una materia previa. Las previas son las materias pendientes de aprobación de ciclos anteriores."
    };
  },

  async previas(alumno) {
    const cicloActual = cicloLectivoActual();
    const fuentes = await fuentesDe(alumno);
    return { cicloActual, ...armarPrevias(alumno, fuentes, { cicloActual }) };
  }
};

export default studentPortalService;
