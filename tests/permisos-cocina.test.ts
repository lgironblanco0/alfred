import assert from "node:assert/strict";
import type { Server } from "node:http";
import { after, before, describe, it } from "node:test";
import { prisma } from "../src/db.js";
import { authHeaders, login } from "./helpers/auth.js";

process.env.LOG_LEVEL = "silent";

interface Linea {
  id: number;
  productoId: number;
  destino: string;
  cantidad: number;
  estado: string;
  motivoAnulacion: string | null;
}

interface Servicio {
  id: number;
  total: number;
  lineas: Linea[];
}

interface Sala {
  mesas: Array<{ id: number; servicio: { id: number } | null }>;
  productos: Array<{ id: number; destino: string; precio: number }>;
}

let server: Server;
let baseUrl: string;
const tokens: Record<"gerente" | "camarero" | "cocina", string> = { gerente: "", camarero: "", cocina: "" };

async function call<T>(who: keyof typeof tokens, path: string, body?: unknown) {
  const response = await fetch(`${baseUrl}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: authHeaders(tokens[who]),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json().catch(() => ({}))) as T };
}

before(async () => {
  const { app } = await import("../src/app.js");
  server = app.listen(0);
  await new Promise<void>((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("sin puerto");
  baseUrl = `http://127.0.0.1:${address.port}`;
  tokens.gerente = await login(baseUrl, "0");
  tokens.camarero = await login(baseUrl, "2");
  tokens.cocina = await login(baseUrl, "14");
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  await prisma.$disconnect();
});

/** Abre una mesa libre con un plato y una bebida (2 unidades cada uno). */
async function abrirMesa(): Promise<{ servicio: Servicio; plato: Linea; bebida: Linea }> {
  const sala = await call<Sala>("camarero", "/api/sala");
  const mesa = sala.body.mesas.find((item) => !item.servicio);
  const plato = sala.body.productos.find((item) => item.destino === "COCINA");
  const bebida = sala.body.productos.find((item) => item.destino === "BARRA");
  assert.ok(mesa && plato && bebida);
  const abierto = await call<Servicio>("camarero", "/api/servicios", { mesaId: mesa.id, pax: 2 });
  assert.equal(abierto.status, 201);
  await call("camarero", `/api/servicios/${abierto.body.id}/items`, { productoId: plato.id, cantidad: 2, numeroAsiento: 1 });
  const conLineas = await call<Servicio>("camarero", `/api/servicios/${abierto.body.id}/items`, {
    productoId: bebida.id,
    cantidad: 2,
    numeroAsiento: 1,
  });
  const lineaPlato = conLineas.body.lineas.find((linea) => linea.destino === "COCINA");
  const lineaBebida = conLineas.body.lineas.find((linea) => linea.destino === "BARRA");
  assert.ok(lineaPlato && lineaBebida);
  return { servicio: conLineas.body, plato: lineaPlato, bebida: lineaBebida };
}

describe("perfil de cocina y permisos por área", () => {
  it("cocina no puede abrir mesas, tomar nota ni eliminar", async () => {
    const { servicio, plato } = await abrirMesa();
    const sala = await call<Sala>("cocina", "/api/sala");
    const libre = sala.body.mesas.find((item) => !item.servicio);
    assert.ok(libre);

    assert.equal((await call("cocina", "/api/servicios", { mesaId: libre.id, pax: 2 })).status, 403);
    assert.equal(
      (await call("cocina", `/api/servicios/${servicio.id}/items`, { productoId: plato.productoId, numeroAsiento: 1 })).status,
      403,
    );
    assert.equal((await call("cocina", `/api/servicios/${servicio.id}/call`, {})).status, 403);
    assert.equal((await call("cocina", `/api/lineas/${plato.id}/anular`, { motivo: "ERROR" })).status, 403);
    assert.equal((await call("cocina", "/api/inventario")).status, 403);
  });

  it("cada área marca listo lo suyo; el gerente puede todo", async () => {
    const { servicio, plato, bebida } = await abrirMesa();
    await call("camarero", `/api/servicios/${servicio.id}/call`, {});

    assert.equal((await call("camarero", `/api/lineas/${plato.id}/ready`, {})).status, 403);
    assert.equal((await call("cocina", `/api/lineas/${bebida.id}/ready`, {})).status, 403);
    assert.equal((await call("cocina", `/api/lineas/${plato.id}/ready`, {})).status, 200);
    assert.equal((await call("gerente", `/api/lineas/${bebida.id}/ready`, {})).status, 200);
  });

  it("sala no elimina un plato ya enviado a cocina; el gerente sí", async () => {
    const { servicio, plato, bebida } = await abrirMesa();
    await call("camarero", `/api/servicios/${servicio.id}/call`, {});

    const bloqueado = await call<{ error?: string }>("camarero", `/api/lineas/${plato.id}/anular`, { motivo: "ERROR" });
    assert.equal(bloqueado.status, 403);
    assert.equal((await call("camarero", `/api/lineas/${bebida.id}/anular`, { motivo: "INVITACION" })).status, 200);
    assert.equal((await call("gerente", `/api/lineas/${plato.id}/anular`, { motivo: "ERROR" })).status, 200);
  });

  it("solo acepta error o invitación como motivo", async () => {
    const { plato } = await abrirMesa();
    const response = await call("camarero", `/api/lineas/${plato.id}/anular`, { motivo: "otro" });
    assert.equal(response.status, 400);
  });

  it("la unidad eliminada queda visible y tachada, y no se cobra", async () => {
    const { servicio, plato } = await abrirMesa();
    const totalAntes = servicio.total;

    const response = await call<Servicio>("camarero", `/api/lineas/${plato.id}/anular`, { motivo: "INVITACION" });
    assert.equal(response.status, 200);

    const original = response.body.lineas.find((linea) => linea.id === plato.id);
    const eliminada = response.body.lineas.find(
      (linea) => linea.productoId === plato.productoId && linea.estado === "ANULADO",
    );
    assert.equal(original?.cantidad, 1, "queda una unidad activa");
    assert.equal(eliminada?.cantidad, 1, "la unidad eliminada sigue en la comanda");
    assert.equal(eliminada?.motivoAnulacion, "INVITACION");

    const sala = await call<Sala & { productos: Array<{ id: number; precio: number }> }>("camarero", "/api/sala");
    const precio = sala.body.productos.find((item) => item.id === plato.productoId)?.precio ?? 0;
    assert.equal(response.body.total, totalAntes - precio);
  });
});
