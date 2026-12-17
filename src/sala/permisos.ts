import { HttpError } from "../errors";

/** Roles que trabajan en sala y barra (toman y gestionan comandas). */
export const ROLES_SALA = ["CAMARERO", "ENCARGADO", "GERENTE"] as const;

/** Motivos válidos para eliminar una línea de comanda. */
export const MOTIVOS_ANULACION = ["ERROR", "INVITACION"] as const;
export type MotivoAnulacion = (typeof MOTIVOS_ANULACION)[number];

export const MOTIVO_LABEL: Record<MotivoAnulacion, string> = {
  ERROR: "Error",
  INVITACION: "Invitación",
};

type LineaArea = { estado: string; destino: string };

/**
 * Cada área gestiona lo suyo: cocina marca sus platos y sala/barra lo suyo.
 * El gerente puede actuar sobre cualquier área.
 */
export function assertPuedeMarcarListo(rol: string | undefined, linea: LineaArea): void {
  if (rol === "GERENTE") return;
  const area = linea.destino === "COCINA" ? "COCINA" : "BARRA";
  if (area === "COCINA" && rol === "COCINA") return;
  if (area === "BARRA" && (rol === "CAMARERO" || rol === "ENCARGADO")) return;
  throw new HttpError(
    403,
    area === "COCINA"
      ? "Solo cocina o el gerente pueden marcar listo un plato de cocina"
      : "Solo sala/barra o el gerente pueden marcar lista una bebida de barra",
    { code: "FORBIDDEN" },
  );
}

/**
 * Cocina nunca elimina. Sala y barra pueden eliminar lo que aún no han
 * enviado y las líneas de barra; un plato ya enviado a cocina solo lo
 * elimina el gerente, para que cocina y sala lo coordinen en persona.
 */
export function assertPuedeAnular(rol: string | undefined, linea: LineaArea): void {
  if (rol === "GERENTE") return;
  if (rol === "CAMARERO" || rol === "ENCARGADO") {
    if (linea.estado === "PENDIENTE" || linea.destino !== "COCINA") return;
    throw new HttpError(
      403,
      "Este plato ya está en cocina. Solo el gerente puede eliminarlo: coordinadlo con cocina.",
      { code: "FORBIDDEN" },
    );
  }
  throw new HttpError(403, "Cocina no puede eliminar líneas de comanda. Coordínalo con sala.", {
    code: "FORBIDDEN",
  });
}
