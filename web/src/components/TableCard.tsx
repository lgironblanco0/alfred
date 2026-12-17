import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { elapsedMinutes, formatTimer, timerTone } from "../lib/format";
import type { Mesa } from "../types";

type TableCardProps = {
  mesa: Mesa;
  selected: boolean;
  mergeSelected: boolean;
  mergeMode: boolean;
  now: number;
  onSelect: (id: number) => void;
  accent: boolean;
};

function cardSize(pax: number, clase: string): string {
  if (clase === "PUNTO_BARRA") {
    return "min-w-[112px] min-h-[96px] px-4 py-4";
  }
  if (pax <= 2) return "min-w-[128px] min-h-[112px] px-5 py-4";
  if (pax <= 4) return "min-w-[168px] min-h-[140px] px-5 py-5";
  if (pax <= 6) return "min-w-[220px] min-h-[168px] px-6 py-5";
  return "min-w-[268px] min-h-[196px] px-6 py-6";
}

export function TableCard({
  mesa,
  selected,
  mergeSelected,
  mergeMode,
  now,
  onSelect,
  accent,
}: TableCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: mesa.id,
  });
  const servicio = mesa.servicio;
  const pax = servicio?.pax ?? mesa.capacidad;
  const minutes = servicio ? elapsedMinutes(servicio.openedAt, now) : 0;
  const tone = servicio ? timerTone(minutes) : "ok";
  const joined = servicio && servicio.mesaLabels.length > 1 ? servicio.mesaLabels.join(" · ") : mesa.label;

  const mesaNumero = joined.replace(/[^0-9]/g, "") || String(mesa.numeroMesa);
  const mesaTitulo = servicio ? `MESA ${mesaNumero}` : `MESA ${mesaNumero}`;

  return (
    <button
      type="button"
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      data-mesa-label={joined}
      data-mesa-numero={mesaNumero}
      onClick={(event) => {
        event.currentTarget.focus();
        onSelect(mesa.id);
      }}
      className={`group relative flex min-h-[110px] flex-col justify-between rounded-2xl border text-left transition duration-200 hover:-translate-y-0.5 ${cardSize(pax, mesa.clase)} ${
        isDragging ? "opacity-70" : ""
      } ${
        selected
          ? "border-accent bg-raised ring-1 ring-accent/50"
          : mergeSelected
            ? "border-alert bg-raised ring-1 ring-alert/40"
            : accent
              ? "border-accent/30 bg-raised hover:border-accent/60"
              : "border-line bg-sunken hover:border-white/15"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className={`text-[17px] font-semibold tracking-tight ${servicio ? "text-ink" : "text-soft"}`}>
            {mesaTitulo}
          </span>
          {servicio ? (
            <span className="mt-0.5 text-[12px] text-mute">{servicio.pax} pax</span>
          ) : (
            <span className="mt-0.5 text-[11px] uppercase tracking-[0.1em] text-subtle">Libre</span>
          )}
        </div>
        {servicio ? (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
              tone === "ok"
                ? "bg-ok/15 text-ok"
                : tone === "warn"
                  ? "bg-warn/15 text-warn"
                  : "bg-alert/15 text-alert"
            }`}
          >
            {formatTimer(minutes)}
          </span>
        ) : null}
      </div>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
        {servicio ? (
          <>
            <span className="text-[15px] font-semibold tabular-nums text-ink">{(servicio.total / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" })}</span>
            <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-accent">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              {mergeMode ? "Unir" : "Activa"}
            </span>
          </>
        ) : mergeMode ? (
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent">Añadir</span>
        ) : (
          <span className="text-[12px] text-subtle">Sin servicio</span>
        )}
      </div>
    </button>
  );
}
