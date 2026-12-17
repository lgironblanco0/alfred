import type { Linea, Rol } from "../types";

export type MotivoAnulacion = "ERROR" | "INVITACION";

export const MOTIVOS_ANULACION: Array<{ id: MotivoAnulacion; label: string; detalle: string }> = [
  { id: "ERROR", label: "Error", detalle: "Se tomó mal la nota o se equivocó el pedido." },
  { id: "INVITACION", label: "Invitación", detalle: "Cortesía de la casa: no se cobra." },
];

export function motivoLabel(motivo: string | null): string {
  return MOTIVOS_ANULACION.find((item) => item.id === motivo)?.label ?? motivo ?? "Sin motivo";
}

function area(linea: Pick<Linea, "destino">): "COCINA" | "BARRA" {
  return linea.destino === "COCINA" ? "COCINA" : "BARRA";
}

/** Igual que en el servidor: cada área marca lo suyo; el gerente, todo. */
export function puedeMarcarListo(rol: Rol | undefined, linea: Pick<Linea, "destino">): boolean {
  if (rol === "GERENTE") return true;
  if (area(linea) === "COCINA") return rol === "COCINA";
  return rol === "CAMARERO" || rol === "ENCARGADO";
}

/** Cocina nunca elimina; sala no elimina platos ya enviados a cocina. */
export function puedeAnular(rol: Rol | undefined, linea: Pick<Linea, "destino" | "estado">): boolean {
  if (linea.estado === "ANULADO" || linea.estado === "PAID") return false;
  if (rol === "GERENTE") return true;
  if (rol === "CAMARERO" || rol === "ENCARGADO") {
    return linea.estado === "PENDIENTE" || area(linea) !== "COCINA";
  }
  return false;
}
