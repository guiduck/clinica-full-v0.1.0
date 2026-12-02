import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { PAIRING_STEPS } from "./constants";
import type { PairingStep } from "./types";

export function PairingStepper({ step, complete }: { step: PairingStep; complete: boolean }) {
  return <ol aria-label="Etapas para vincular seu WhatsApp" className="grid grid-cols-3 gap-2 border-b pb-5">
    {PAIRING_STEPS.map((item) => {
      const done = complete || item.number < step;
      const current = !complete && item.number === step;
      return <li key={item.number} aria-current={current ? "step" : undefined} className="flex min-w-0 flex-col items-center gap-2 text-center">
        <span className={cn("grid size-8 place-items-center rounded-full border text-sm font-semibold", done && "border-primary bg-primary text-primary-foreground", current && "border-primary bg-brand-soft text-primary", !done && !current && "border-border bg-muted text-muted-foreground")}>
          {done && <Check aria-hidden="true" className="size-4" />}
          {!done && item.number}
        </span>
        <span className={cn("text-xs leading-4", current && "font-semibold text-foreground", !current && "text-muted-foreground")}>{item.label}<span className="sr-only">{done && " — concluída"}</span></span>
      </li>;
    })}
  </ol>;
}
