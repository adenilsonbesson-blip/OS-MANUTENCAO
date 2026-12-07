import { useEffect } from 'react';
import { Check, Pencil, Play, Printer, Trash2, X } from 'lucide-react';
import {
  formatBlocoLabel,
  formatPtBrDateTime,
  isOrderExecuting,
  isOrderLate,
} from '../lib/dateUtils';
import type { AuthUser, ServiceOrder } from '../types';
import { StatusIndicator } from './StatusIndicator';

interface OrderDetailModalProps {
  order: ServiceOrder | null;
  user: AuthUser;
  onClose: () => void;
  onEdit: (order: ServiceOrder) => void;
  onDelete: (order: ServiceOrder) => void;
  onStart: (order: ServiceOrder) => void;
  onComplete: (order: ServiceOrder) => void;
}

export function OrderDetailModal({
  order,
  user,
  onClose,
  onEdit,
  onDelete,
  onStart,
  onComplete,
}: OrderDetailModalProps) {
  useEffect(() => {
    if (!order) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [order, onClose]);

  if (!order) return null;

  const isDone = order.status === 'Executado';
  const isExec = isOrderExecuting(order);
  const isLate = isOrderLate(order);
  const canManage = user.perfil === 'Portaria' || user.perfil === 'Administrador';
  const canStart =
    !isDone && !isExec && (user.perfil === 'Responsavel' || user.perfil === 'Administrador');
  const canComplete = !isDone && (user.perfil === 'Responsavel' || user.perfil === 'Administrador');

  const modalBorder = isDone
    ? 'border-emerald-300 dark:border-emerald-800'
    : isExec
      ? 'border-blue-300 dark:border-blue-800'
      : isLate
        ? 'border-red-300 dark:border-red-800'
        : 'border-amber-300 dark:border-amber-800';

  const headerTone = isDone
    ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/70'
    : isExec
      ? 'bg-blue-50/90 dark:bg-blue-950/35 border-blue-200 dark:border-blue-800/70'
      : isLate
        ? 'bg-red-50/90 dark:bg-red-950/40 border-red-200 dark:border-red-800/70'
        : 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-os-title"
    >
      <div
        className={`w-full max-w-xl max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 border-t sm:border ${modalBorder} rounded-t-2xl sm:rounded-xl shadow-xl overflow-hidden`}
      >
        <div
          className={`flex items-start justify-between gap-3 px-4 sm:px-6 py-4 sm:py-5 border-b shrink-0 ${headerTone}`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
              <h2
                id="detail-os-title"
                className="font-mono tabular-nums text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
              >
                {order.numeroOS}
              </h2>
              <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                ·
              </span>
              <StatusIndicator order={order} />
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              {formatBlocoLabel(order.bloco)} · Apto {order.apartamento} · {order.tipoServico}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              aria-label="Imprimir ordem"
              title="Imprimir"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 sm:space-y-6">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5 sm:gap-y-4 text-sm">
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Bloco / Apartamento</dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-white">
                {formatBlocoLabel(order.bloco)} — Apto{' '}
                <span className="font-mono tabular-nums">{order.apartamento}</span>
              </dd>
            </div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Tipo de serviço</dt>
              <dd className="mt-1 font-medium text-slate-900 dark:text-white">
                {order.tipoServico}
              </dd>
            </div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Data e hora de abertura</dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {formatPtBrDateTime(order.dataAbertura, true)}
              </dd>
            </div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Previsão de execução</dt>
              <dd
                className={`mt-1 font-mono tabular-nums ${
                  isLate
                    ? 'font-semibold text-red-700 dark:text-red-400'
                    : 'text-slate-800 dark:text-slate-200'
                }`}
              >
                {formatPtBrDateTime(order.dataExecucao, false)}
              </dd>
            </div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Solicitante</dt>
              <dd className="mt-1 text-slate-800 dark:text-slate-200">{order.solicitante}</dd>
            </div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Responsável</dt>
              <dd className="mt-1 text-slate-800 dark:text-slate-200">{order.nomeResponsavel}</dd>
            </div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Porteiro</dt>
              <dd className="mt-1 text-slate-800 dark:text-slate-200">{order.nomePorteiro}</dd>
            </div>
            <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">Conclusão</dt>
              <dd className="mt-1 font-mono tabular-nums text-slate-800 dark:text-slate-200">
                {isDone
                  ? formatPtBrDateTime(order.dataConclusao, true)
                  : 'Aguardando execução'}
              </dd>
            </div>
          </dl>

          <div>
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Descrição do serviço
            </h3>
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
              {order.descricao}
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3.5 sm:py-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0 no-print">
          {canManage && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(order);
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" />
                Editar
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDelete(order);
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap sm:ml-auto">
            {canStart && (
              <button
                type="button"
                onClick={() => onStart(order)}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                Iniciar serviço
              </button>
            )}
            {canComplete && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onComplete(order);
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-10 sm:h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                Dar baixa
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none h-10 sm:h-9 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
