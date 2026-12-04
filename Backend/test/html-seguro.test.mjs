/* Limpiador de HTML de Aula Prece (Shared/src/html-seguro.mjs). */
import assert from "node:assert/strict";
import test from "node:test";
import { colorSeguro, htmlSeguro, textoVisible } from "../../Shared/src/html-seguro.mjs";

test("conserva los formatos de la barra del editor", () => {
  const entrada = '<h3 style="text-align: center">Integradora</h3><p style="line-height: 1.5">El <b>lunes</b> <i>en línea</i> <u>sí</u> <strike>no</strike> <span style="color: rgb(179, 38, 30);">rojo</span> <span style="background-color: #fde68a">TP 3</span></p><ul><li>Uno</li></ul><ol><li>Dos</li></ol><blockquote>Cita</blockquote><p><a href="https://drive.google.com/x">guía</a></p>';
  assert.equal(
    htmlSeguro(entrada),
    '<h3 style="text-align: center">Integradora</h3><p style="line-height: 1.5">El <strong>lunes</strong> <em>en línea</em> <u>sí</u> <s>no</s> <span style="color: #b3261e">rojo</span> <span style="background-color: #fde68a">TP 3</span></p><ul><li>Uno</li></ul><ol><li>Dos</li></ol><blockquote>Cita</blockquote><p><a href="https://drive.google.com/x" target="_blank" rel="noopener noreferrer">guía</a></p>'
  );
});

test("descarta scripts, eventos, iframes, imágenes y enlaces peligrosos", () => {
  const casos = [
    '<script>alert(1)</script><p>hola</p>',
    '<p onclick="alert(1)">hola</p>',
    '<img src=x onerror=alert(1)><p>hola</p>',
    '<iframe src="https://mal.com"></iframe><p>hola</p>',
    '<p>hola<style>p{color:red}</style></p>',
    '<a href="javascript:alert(1)">hola</a>',
    '<a href="jav&#x61;script:alert(1)">hola</a>',
    '<a href="  JaVaScRiPt:alert(1)">hola</a>',
    '<svg onload=alert(1)><circle/></svg><p>hola</p>',
    '<p style="background:url(javascript:alert(1))">hola</p>',
    '<p style="color: expression(alert(1))">hola</p>',
    '<scr<script>ipt>alert(1)</script>hola'
  ];
  for (const caso of casos) {
    const limpio = htmlSeguro(caso);
    assert.doesNotMatch(limpio, /script|onerror|onclick|onload|iframe|<img|<svg|expression|url\(/i, `${caso} -> ${limpio}`);
    assert.match(textoVisible(limpio), /hola/);
  }
  assert.equal(htmlSeguro('<a href="javascript:alert(1)">hola</a>'), "hola");
});

test("lo pegado desde Word queda en formato básico", () => {
  const word = '<!--[if gte mso 9]><xml>x</xml><![endif]--><div class="MsoNormal" style="margin:0;font-family:Calibri;text-align:center"><span lang="ES" style="font-size:14pt;mso-bidi-font-weight:bold">Hola <o:p></o:p></span></div><font color="#404d94">azul</font>';
  assert.equal(htmlSeguro(word), '<p style="text-align: center">Hola </p><span style="color: #404d94">azul</span>');
});

test("texto sin formato y etiquetas mal cerradas", () => {
  assert.equal(htmlSeguro("Hola\nmundo\n\nSegundo <párrafo> & más"), "<p>Hola<br>mundo</p><p>Segundo &lt;párrafo&gt; &amp; más</p>");
  assert.equal(htmlSeguro("<p><strong>sin cerrar<p>otro"), "<p><strong>sin cerrar<p>otro</p></strong></p>");
  assert.equal(htmlSeguro("<p>a</em>b</p>"), "<p>ab</p>");
  assert.equal(htmlSeguro(null), "");
  assert.equal(textoVisible("<p>Hola&nbsp;<strong>chicos</strong></p><p>2</p>"), "Hola chicos\n2");
  assert.equal(textoVisible("<p><br></p>"), "");
});

test("negrita, cursiva, subrayado y tachado escritos como estilo pasan a etiquetas", () => {
  assert.equal(
    htmlSeguro('<p><span style="font-weight: bold;">lunes</span> <span style="font-style: italic; color: rgb(179, 38, 30);">rojo</span> <span style="text-decoration-line: underline line-through;">x</span> <span style="font-weight: 400">normal</span></p>'),
    '<p><strong>lunes</strong> <span style="color: #b3261e"><em>rojo</em></span> <u><s>x</s></u> normal</p>'
  );
});

test("colores", () => {
  assert.equal(colorSeguro("#ABC"), "#aabbcc");
  assert.equal(colorSeguro("rgb(64, 77, 148)"), "#404d94");
  assert.equal(colorSeguro("rgba(0,0,0,0)"), null);
  assert.equal(colorSeguro("red; background:url(x)"), null);
});
