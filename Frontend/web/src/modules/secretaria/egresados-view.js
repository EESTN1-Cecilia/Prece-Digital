import { useCallback, useEffect, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { Modal } from "../../components/ui/index.js";
import { PaseAnioService } from "./pase-anio-service.js";

/* Egresados (Secretaría): alumnos que terminaron 7.° año. Cada ficha guarda una
   copia completa del legajo al momento del egreso, así no se pierden sus datos. */

function fechaCorta(iso) {
  if (!iso) return "—";
  const [anio, mes, dia] = String(iso).slice(0, 10).split("-");
  return dia && mes && anio ? `${dia}/${mes}/${anio}` : String(iso);
}

function tecnicaturaCorta(tecnicatura) {
  return tecnicatura ? tecnicatura.replace("Técnico en ", "") : "—";
}

function valor(dato) {
  if (dato === null || dato === undefined || dato === "") return "—";
  if (typeof dato === "boolean") return dato ? "Sí" : "No";
  return String(dato);
}

/* Datos del legajo guardado que se muestran en la ficha, si existen. */
const CAMPOS_LEGAJO = [
  ["fechaNacimiento", "Fecha de nacimiento", fechaCorta],
  ["genero", "Género"],
  ["nacionalidad", "Nacionalidad"],
  ["domicilio", "Domicilio"],
  ["localidad", "Localidad"],
  ["telefono", "Teléfono"],
  ["email", "Correo"],
  ["fechaAlta", "Fecha de ingreso", fechaCorta],
  ["condicion", "Condición"],
  ["observaciones", "Observaciones"]
];

function Ficha({ egresado }) {
  const legajo = egresado.legajo ?? {};
  const contacto = legajo.contacto ?? {};
  const datos = CAMPOS_LEGAJO
    .map(([clave, etiqueta, formato]) => {
      const crudo = legajo[clave] ?? contacto[clave];
      return crudo === undefined || crudo === null || crudo === "" ? null : [etiqueta, formato ? formato(crudo) : valor(crudo)];
    })
    .filter(Boolean);

  return h("div", { className: "egr-ficha" },
    h("div", { className: "egr-ficha__datos" },
      [
        ["DNI", valor(egresado.dni)],
        ["Curso de egreso", `${egresado.curso}° ${egresado.division}`],
        ["Tecnicatura", egresado.tecnicatura ?? "—"],
        ["Turno", valor(egresado.turno)],
        ["Ciclo de egreso", valor(egresado.anioEgreso)],
        ["Fecha de egreso", fechaCorta(egresado.fechaEgreso)],
        ...datos,
        ["Registrado por", valor(egresado.responsable)]
      ].map(([etiqueta, texto]) => h("div", { key: etiqueta }, h("span", null, etiqueta), h("strong", null, texto)))),
    h("a", { className: "pase-boton pase-boton--claro", href: `#/alumnos/${encodeURIComponent(egresado.alumnoId)}` }, "Ver legajo completo →"));
}

export default function EgresadosView() {
  const [filas, setFilas] = useState([]);
  const [anios, setAnios] = useState([]);
  const [tecnicaturas, setTecnicaturas] = useState([]);
  const [filtros, setFiltros] = useState({ q: "", anio: "", tecnicatura: "" });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const [ficha, setFicha] = useState(null);
  const [cargandoFicha, setCargandoFicha] = useState(false);
  const [descargando, setDescargando] = useState(false);

  const cargar = useCallback(async (actuales) => {
    setCargando(true);
    setError(null);
    try {
      const respuesta = await PaseAnioService.egresados(actuales);
      setFilas(respuesta?.data ?? []);
      setAnios(respuesta?.anios ?? []);
      setTecnicaturas(respuesta?.tecnicaturas ?? []);
    } catch (fallo) {
      setError(fallo?.mensaje || fallo?.message || "No se pudo cargar la lista de egresados.");
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const espera = setTimeout(() => cargar(filtros), filtros.q ? 300 : 0);
    return () => clearTimeout(espera);
  }, [filtros, cargar]);

  async function abrirFicha(fila) {
    setFicha({ ...fila, legajo: null });
    setCargandoFicha(true);
    try {
      setFicha(await PaseAnioService.egresado(fila.id));
    } catch {
      /* Si falla, la ficha muestra lo que ya está en la tabla. */
    } finally {
      setCargandoFicha(false);
    }
  }

  async function descargarExcel() {
    if (descargando || filas.length === 0) return;
    setDescargando(true);
    try {
      const XLSX = await import("xlsx");
      const hoja = XLSX.utils.json_to_sheet(filas.map((fila, indice) => ({
        "N°": indice + 1,
        Apellido: fila.apellido ?? "",
        Nombre: fila.nombre ?? "",
        DNI: fila.dni ?? "",
        Curso: `${fila.curso}° ${fila.division}`,
        Tecnicatura: fila.tecnicatura ?? "",
        Turno: fila.turno ?? "",
        "Ciclo de egreso": fila.anioEgreso ?? "",
        "Fecha de egreso": fechaCorta(fila.fechaEgreso),
        Correo: fila.email ?? "",
        Teléfono: fila.telefono ?? ""
      })));
      hoja["!cols"] = [6, 22, 22, 14, 10, 26, 10, 14, 14, 28, 16].map((wch) => ({ wch }));
      hoja["!autofilter"] = { ref: hoja["!ref"] };
      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, hoja, "Egresados");
      XLSX.writeFile(libro, `Egresados${filtros.anio ? `_${filtros.anio}` : ""}.xlsx`);
    } catch (fallo) {
      setError(`No se pudo descargar el Excel: ${fallo?.message || "error desconocido"}`);
    } finally {
      setDescargando(false);
    }
  }

  const cambiar = (campo) => (evento) => setFiltros((actual) => ({ ...actual, [campo]: evento.target.value }));

  return h("section", { className: "secretaria-dashboard pase-anio egresados" },
    h("header", { className: "pase-cabecera" },
      h("div", null,
        h("p", { className: "secretaria-eyebrow" }, "Secretaría · Archivo"),
        h("h1", { className: "secretaria-title" }, "Egresados"),
        h("p", { className: "pase-cabecera__texto" }, "Alumnos que terminaron 7° año. Sus datos quedan guardados aunque ya no figuren como alumnos activos.")),
      h("div", { className: "pase-cabecera__acciones" },
        h("a", { className: "pase-boton pase-boton--claro", href: "#/secretaria/pase-de-anio" }, "← Pase de año"),
        h("button", { type: "button", className: "pase-boton", onClick: descargarExcel, disabled: descargando || filas.length === 0 }, descargando ? "Descargando…" : "Descargar Excel"))),

    h("div", { className: "egr-filtros" },
      h("label", { className: "egr-filtros__buscar" },
        h("span", null, "Buscar"),
        h("input", { type: "search", value: filtros.q, placeholder: "Apellido, nombre o DNI", onChange: cambiar("q") })),
      h("label", null,
        h("span", null, "Ciclo de egreso"),
        h("select", { value: filtros.anio, onChange: cambiar("anio") },
          h("option", { value: "" }, "Todos"),
          anios.map((anio) => h("option", { key: anio, value: anio }, anio)))),
      h("label", null,
        h("span", null, "Tecnicatura"),
        h("select", { value: filtros.tecnicatura, onChange: cambiar("tecnicatura") },
          h("option", { value: "" }, "Todas"),
          tecnicaturas.map((tecnicatura) => h("option", { key: tecnicatura, value: tecnicatura }, tecnicatura))))),

    error ? h("div", { className: "pase-aviso pase-aviso--error", role: "alert" }, error) : null,

    cargando
      ? h("p", { className: "pase-vacio" }, "Cargando egresados…")
      : filas.length === 0
        ? h("div", { className: "pase-vacio egr-vacio" },
          h("strong", null, "Todavía no hay egresados."),
          h("p", null, "Cuando hagas el pase de año de un 7°, sus alumnos aparecen acá."))
        : h("div", { className: "egr-tabla" },
          h("p", { className: "egr-total" }, `${filas.length} ${filas.length === 1 ? "egresado" : "egresados"}`),
          h("table", null,
            h("thead", null, h("tr", null, ["Alumno", "DNI", "Curso", "Tecnicatura", "Ciclo", "Fecha de egreso", ""].map((titulo, i) => h("th", { key: i }, titulo)))),
            h("tbody", null, filas.map((fila) => h("tr", { key: fila.id },
              h("td", null, h("strong", null, `${fila.apellido}, ${fila.nombre}`)),
              h("td", null, valor(fila.dni)),
              h("td", null, h("span", { className: "egr-curso" }, `${fila.curso}° ${fila.division}`)),
              h("td", null, tecnicaturaCorta(fila.tecnicatura)),
              h("td", null, fila.anioEgreso),
              h("td", null, fechaCorta(fila.fechaEgreso)),
              h("td", null, h("button", { type: "button", className: "egr-ver", onClick: () => abrirFicha(fila) }, "Ver ficha →"))))))),

    h(Modal, {
      abierto: Boolean(ficha),
      titulo: ficha ? `${ficha.apellido}, ${ficha.nombre}` : "",
      descripcion: cargandoFicha ? "Cargando ficha…" : "Ficha guardada al momento del egreso",
      tamano: "medio",
      onCerrar: () => setFicha(null)
    }, ficha ? h(Ficha, { egresado: ficha }) : null));
}
