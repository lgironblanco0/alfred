import { expect, type Page } from "@playwright/test";

/**
 * El login ofrece cuatro perfiles de demostración (ver LoginModal.tsx).
 * Cada botón entra con un código fijo del seed:
 *   Gerente → "0", Encargado → "1" (Responsable), Camarero → "2" (Camareros),
 *   Cocina → "14" (Cocina).
 */
export type Perfil = "Gerente" | "Encargado" | "Camarero" | "Cocina";

export const NOMBRE_PERFIL: Record<Perfil, string> = {
  Gerente: "Gerente",
  Encargado: "Responsable",
  Camarero: "Camareros",
  Cocina: "Cocina",
};

export function loginDialog(page: Page) {
  return page.getByRole("dialog", { name: "Entrar en ALFRED" });
}

export function botonPerfil(page: Page, perfil: Perfil) {
  return loginDialog(page).getByRole("button", { name: new RegExp(`^${perfil}\\b`) });
}

export async function entrar(page: Page, perfil: Perfil = "Camarero") {
  const dialog = loginDialog(page);
  await expect(dialog).toBeVisible();
  await botonPerfil(page, perfil).click();
  await expect(dialog).toBeHidden();
}

export async function salir(page: Page) {
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(loginDialog(page)).toBeVisible();
}
