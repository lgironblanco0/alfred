import { formatTimer, money } from "../lib/format";
import type { Sala, Servicio, Usuario } from "../types";

type CajaBoardProps = {
  sala: Sala;
  now: number;
  busy: boolean;
  usuario: Usuario | null;
  onLogin: () => void;
  onRequestPay: (servicioId: number) => void;
};

type Cuenta = {
  servicio: Servicio;
  mesas: string;
};

function abrirCuentas(sala: Sala): Cuenta[] {
  const map = new Map<number, Cuenta>();

  for (const mesa of sala.mesas) {
    const servicio = mesa.servicio;
    if (!servicio || servicio.estado !== "ABIERTA") continue;

    const existing = map.get(servicio.id);
    if (existing) {
      existing.mesas = servicio.mesaLabels.join(" + ");
      continue;
    }

    map.set(servicio.id, {
      servicio,
      mesas: servicio.mesaLabels.join(" + "),
    });
  }

  return [...map.values()].sort(
    (a, b) => new Date(a.servicio.openedAt).getTime() - new Date(b.servicio.openedAt).getTime(),
  );
}

export function CajaBoard({ sala, now, busy, usuario, onLogin, onRequestPay }: CajaBoardProps) {
  const cuentas = abrirCuentas(sala);
  const totalAbierto = cuentas.reduce((sum, cuenta) => sum + cuenta.servicio.total, 0);
  const puedeCobrar = usuario?.rol === "ENCARGADO" || usuario?.rol === "GERENTE";

  return (
    <div className="flex h-full flex-col">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-[0.18em] text-accent">Caja</p>
          <h1 className="mt-2 text-[24px] font-semibold tracking-tight sm:text-[30px]">Cuentas abiertas</h1>
          <p className="mt-1 text-[14px] text-mute">
            {cuentas.length} mesas · {money(totalAbierto)} pendiente de cobro
          </p>
        </div>
        <div className="text-left sm:text-right">
          {usuario ? (
            <>
              <p className="text-[13px] font-semibold">{usuario.nombre}</p>
              <p className="text-[11px] uppercase tracking-[0.08em] text-mute">{usuario.rol}</p>
              <p className="mt-1 max-w-[240px] text-[11px] text-subtle">
                {puedeCobrar ? "Puede registrar cobros." : "Solo lectura. El cobro requiere Encargado o Gerente."}
              </p>
            </>
          ) : (
            <>
              <p className="text-[12px] text-mute">Sin sesión</p>
              <button
                type="button"
                onClick={onLogin}
                className="mt-1 rounded-xl border border-line hover:bg-white/5 px-3 py-1.5 text-[12px] font-medium"
              >
                Cobrar
              </button>
            </>
          )}
        </div>
      </div>

      {cuentas.length === 0 ? (
        <div className="flex flex-1 items-center justify-center rounded-2xl border border-dashed border-line text-[15px] text-subtle">
          No hay cuentas abiertas.
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-sunken">
            {cuentas.map(({ servicio, mesas }) => {
              const minutos = Math.max(
                0,
                Math.floor((now - new Date(servicio.openedAt).getTime()) / 60000),
              );
              return (
                <li
                  key={servicio.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 sm:flex sm:gap-4 sm:px-5"
                >
                  <div className="min-w-0 sm:w-44 sm:shrink-0">
                    <p className="text-[16px] font-semibold">{mesas}</p>
                    <p className="text-[12px] text-subtle">
                      Servicio {servicio.id} · {servicio.pax} pax
                    </p>
                  </div>
                  <div className="w-16 shrink-0 text-right sm:w-20 sm:text-left">
                    <p className="text-[14px] text-soft">{formatTimer(minutos)}</p>
                    <p className="text-[11px] text-subtle">Abierta</p>
                  </div>
                  <div className="hidden min-w-0 flex-1 sm:block">
                    <p className="text-[13px] text-mute">
                      {servicio.lineas.filter((linea) => linea.estado !== "ANULADO").length} líneas
                    </p>
                    {servicio.descuentoCodigo ? (
                      <p className="text-[12px] text-accent">
                        {servicio.descuentoCodigo} · -{money(servicio.discount)}
                      </p>
                    ) : null}
                  </div>
                  <p className="text-right text-[20px] font-semibold tracking-tight sm:w-28 sm:shrink-0">
                    {money(servicio.saldo ?? servicio.total)}
                    {(servicio.pagado ?? 0) > 0 ? (
                      <span className="block text-[11px] font-normal text-mute">de {money(servicio.total)}</span>
                    ) : null}
                  </p>
                  <button
                    type="button"
                    disabled={busy || Boolean(usuario && !puedeCobrar)}
                    onClick={() => (puedeCobrar ? onRequestPay(servicio.id) : onLogin())}
                    className="col-span-2 w-full shrink-0 rounded-xl bg-accent hover:bg-accent-dim px-5 py-2 text-[13px] font-semibold text-on-accent disabled:cursor-not-allowed disabled:opacity-30 sm:w-auto"
                  >
                    {!usuario ? "Cobrar" : puedeCobrar ? "Cobrar" : "Sin permiso"}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
