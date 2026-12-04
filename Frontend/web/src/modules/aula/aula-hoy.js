import React, { useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { CalendarioService } from "../calendario/calendario-service.js";
import { CATEGORIAS, CLAVE_FOCO, MESES, formatoFecha, hoyEnBuenosAires, partesDe, textoDias, textoPeriodo } from "../calendario/calendario-datos.js";
import { armarHoy, diasParaFecha, fechaCorta } from "./aula-datos.js";

/* Aula Prece · bloque «Hoy» de la tarjeta lateral de Mis aulas: la fecha de hoy, las entregas que
   vencen hoy y las fechas importantes del calendario escolar (las mismas, ya verificadas, que
   usa el aviso del calendario). Si el calendario no responde, el bloque muestra solo la fecha. */

const mayuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

export function BloqueHoy({ vencimientos = [] }) {
  const hoy = hoyEnBuenosAires();
  const [eventos, setEventos] = useState([]);

  useEffect(() => {
    let activo = true;
    CalendarioService.avisos().then((r) => activo && setEventos(r?.eventos ?? [])).catch(() => { /* opcional: sin calendario se muestra solo la fecha */ });
    return () => { activo = false; };
  }, []);

  const entregasHoy = useMemo(() => vencimientos.filter((v) => diasParaFecha(v.venceEn) === 0), [vencimientos]);
  const resumen = useMemo(() => armarHoy({ eventos, hoy, entregasHoy }), [eventos, hoy, entregasHoy]);
  const { mes, dia } = partesDe(hoy);
  const verCalendario = (fecha) => { try { sessionStorage.setItem(CLAVE_FOCO, fecha); } catch { /* opcional */ } };

  const detalle = resumen.esFeriado ? "Feriado" : resumen.importantes ? `${resumen.importantes} ${resumen.importantes === 1 ? "fecha importante" : "fechas importantes"} hoy` : "Sin fechas importantes hoy";

  return h(
    "div",
    { className: "ap-hoy" },
    h("p", { className: "ap-tit-sec" }, "Hoy"),
    h(
      "div",
      { className: "ap-hoy__dia" },
      h("div", { className: "ap-hoy__hoja", "aria-hidden": "true" }, h("i", null, MESES[mes - 1].slice(0, 3).toUpperCase()), h("b", null, dia)),
      h("div", null, h("strong", null, mayuscula(formatoFecha(hoy, { conDia: true }).replace(/ de \d{4}$/, ""))), h("span", null, detalle))
    ),
    entregasHoy.map((v) => h("a", { key: `${v.id}-${v.titulo}`, className: "ap-hoy__evento ap-hoy__evento--entrega", href: `#/aula/${encodeURIComponent(v.id)}/trabajos` }, h("small", null, "Hoy · entrega"), `${v.titulo} vence ${(fechaCorta(v.venceEn) ?? "").split(" · ")[1] ?? "hoy"}`, h("span", null, `${v.materia} · ${v.curso}`))),
    resumen.vigentes.map((e) => h("div", { key: e.id, className: `ap-hoy__evento${e.categoria === "feriado" ? " ap-hoy__evento--feriado" : ""}` }, h("small", null, `Hoy · ${CATEGORIAS[e.categoria] ?? "Fecha importante"}`), e.titulo, h("span", null, textoDias(e, hoy)))),
    resumen.proximo
      ? h("div", { className: "ap-hoy__evento" }, h("small", null, `Próxima fecha importante · ${textoDias(resumen.proximo, hoy)}`), resumen.proximo.titulo, h("span", null, textoPeriodo(resumen.proximo)))
      : null,
    h("a", { className: "ap-hoy__enlace", href: "#/calendario", onClick: () => verCalendario(resumen.proximo?.fechaInicio ?? hoy) }, "Ver el calendario completo ›")
  );
}
