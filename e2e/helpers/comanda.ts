import type { Locator, Page } from "@playwright/test";

/**
 * Desde el rediseño de la sala, el inspector exige elegir una silla o
 * «Compartido (arriba)» antes de añadir productos. Las E2E piden en compartido.
 */
export async function anadirCompartido(scope: Page | Locator, producto: string) {
  await scope.getByRole("button", { name: /^Compartido \(arriba\)/ }).click();
  await scope.getByRole("button", { name: `Añadir ${producto}`, exact: true }).click();
}
