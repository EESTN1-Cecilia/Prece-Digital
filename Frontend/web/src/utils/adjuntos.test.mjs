import test from "node:test";
import assert from "node:assert/strict";
import { dataUrlABlob } from "./adjuntos.js";

test("decodifica una data URL en base64 sin usar fetch", async () => {
  const blob = dataUrlABlob("data:image/png;base64,iVBORw0KGgo=");
  assert.equal(blob.type, "image/png");
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
});

test("acepta data URL de texto y rechaza lo que no es data URL", async () => {
  assert.equal(await dataUrlABlob("data:text/plain,hola%20mundo").text(), "hola mundo");
  assert.throws(() => dataUrlABlob("https://ejemplo.com/a.png"));
});
