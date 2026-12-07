import { AlertTriangle, CheckCircle2, Clock, Wrench } from 'lucide-react';
import { formatPtBrDateTime, isOrderExecuting, isOrderLate } from '../lib/dateUtils';
import type { ServiceOrder } from '../types';

interface StatusIndicatorProps {
  order: ServiceOrder;
  showCompletionTime?: boolean;
}

export function StatusIndicator({ order, showCompletionTime = false }: StatusIndicatorProps) {
  const isDone = order.status === 'Executado';
  const isExec = isOrderExecuting(order);
  const isLate = isOrderLate(order);

  if (isDone) {
    return (
      <div className="inline-flex flex-col items-start">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Executado
        </span>
        {showCompletionTime && order.dataConclusao && (
          <span className="mt-0.5 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {formatPtBrDateTime(order.dataConclusao, true)}
          </span>
        )}
      </div>
    );
  }

  if (isExec) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
        <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Executando Serviço
      </span>
    );
  }

  if (isLate) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Atrasado
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      Em Aberto
    </span>
  );
}
