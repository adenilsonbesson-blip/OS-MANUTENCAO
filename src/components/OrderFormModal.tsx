import { type FormEvent, useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  formatBlocoLabel,
  getTodayIsoDate,
  isValidTime,
  maskTimeValue,
  parseToDateAndTime,
  toBrDateTime,
} from '../lib/dateUtils';
import {
  BLOCOS,
  TIPOS_SERVICO,
  type AuthUser,
  type CreateOrderPayload,
  type EditOrderPayload,
  type Responsavel,
  type ServiceOrder,
} from '../types';

interface OrderFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialOrder: ServiceOrder | null;
  user: AuthUser;
  responsaveis: Responsavel[];
  onClose: () => void;
  onCreate: (payload: CreateOrderPayload) => Promise<{ success: boolean; message?: string }>;
  onEdit: (payload: EditOrderPayload) => Promise<{ success: boolean; message?: string }>;
}

export function OrderFormModal({
  open,
  mode,
  initialOrder,
  user,
  responsaveis,
  onClose,
  onCreate,
  onEdit,
}: OrderFormModalProps) {
  const isPortaria = user.perfil === 'Portaria';

  const [bloco, setBloco] = useState<string>(BLOCOS[0]);
  const [apartamento, setApartamento] = useState('');
  const [solicitante, setSolicitante] = useState('');
  const [data, setData] = useState('');
  const [hora, setHora] = useState('');
  const [tipoServico, setTipoServico] = useState<string>(TIPOS_SERVICO[0]);
  const [usuarioResponsavel, setUsuarioResponsavel] = useState('');
  const [nomePorteiro, setNomePorteiro] = useState('');
  const [descricao, setDescricao] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (mode === 'edit' && initialOrder) {
      const matchedBloco =
        BLOCOS.find((b) => b.toUpperCase() === initialOrder.bloco.toUpperCase()) ??
        initialOrder.bloco;
      setBloco(isPortaria ? user.bloco : matchedBloco);
      setApartamento(initialOrder.apartamento);
      setSolicitante(initialOrder.solicitante);
      const parsed = parseToDateAndTime(initialOrder.dataExecucao);
      setData(parsed.date);
      setHora(parsed.time);
      setTipoServico(initialOrder.tipoServico || TIPOS_SERVICO[0]);
      setUsuarioResponsavel(initialOrder.usuarioResponsavel);
      setNomePorteiro(initialOrder.nomePorteiro);
      setDescricao(initialOrder.descricao);
    } else {
      const defaultBloco = isPortaria ? user.bloco : BLOCOS[0];
      setBloco(defaultBloco);
      setApartamento('');
      setSolicitante('');
      setData(getTodayIsoDate());
      setHora('');
      setTipoServico(TIPOS_SERVICO[0]);
      setUsuarioResponsavel(responsaveis[0]?.usuario ?? '');
      setNomePorteiro(isPortaria ? user.nome : '');
      setDescricao('');
    }
  }, [open, mode, initialOrder, isPortaria, user.bloco, user.nome, responsaveis]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!data || !isValidTime(hora)) {
      setError('Informe uma data e um horário válido no formato HH:MM.');
      return;
    }

    const respObj = responsaveis.find((r) => r.usuario === usuarioResponsavel);
    const nomeResp =
      respObj?.nome ??
      (mode === 'edit' && initialOrder?.usuarioResponsavel === usuarioResponsavel
        ? initialOrder.nomeResponsavel
        : '');

    const basePayload: CreateOrderPayload = {
      bloco: isPortaria ? user.bloco : bloco,
      apartamento: apartamento.trim(),
      solicitante: solicitante.trim(),
      dataHoraExecucao: toBrDateTime(data, hora),
      tipoServico,
      usuarioResponsavel,
      nomeResponsavel: nomeResp,
      nomePorteiro: nomePorteiro.trim(),
      descricao: descricao.trim(),
    };

    if (
      !basePayload.apartamento ||
      !basePayload.solicitante ||
      !basePayload.dataHoraExecucao ||
      !basePayload.usuarioResponsavel ||
      !basePayload.nomePorteiro ||
      !basePayload.descricao
    ) {
      setError('Preencha todos os campos obrigatórios.');
      return;
    }

    setSubmitting(true);
    try {
      const res =
        mode === 'edit' && initialOrder
          ? await onEdit({ ...basePayload, numeroOS: initialOrder.numeroOS })
          : await onCreate(basePayload);

      if (res.success) {
        onClose();
      } else {
        setError(res.message || 'Não foi possível salvar a ordem de serviço.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao salvar ordem.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-colors disabled:bg-slate-100 dark:disabled:bg-slate-800/60 disabled:text-slate-500';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5';

  // Garante que o bloco atual do usuário/ordem sempre apareça como opção válida
  const blocoOptions = Array.from(new Set([...BLOCOS, bloco].filter(Boolean)));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-form-title"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="order-form-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {mode === 'edit' && initialOrder
                ? `Editar ${initialOrder.numeroOS}`
                : 'Abrir nova ordem de serviço'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Preencha os dados do chamado para registro imediato na planilha.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Fechar"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0" noValidate>
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="os-bloco" className={labelClass}>
                Bloco
              </label>
              <select
                id="os-bloco"
                value={bloco}
                onChange={(e) => setBloco(e.target.value)}
                disabled={isPortaria || submitting}
                className={inputClass}
              >
                {blocoOptions.map((b) => (
                  <option key={b} value={b}>
                    {formatBlocoLabel(b)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="os-apto" className={labelClass}>
                Apartamento (Apto)
              </label>
              <input
                id="os-apto"
                type="text"
                value={apartamento}
                onChange={(e) => setApartamento(e.target.value)}
                placeholder="Ex: 102"
                disabled={submitting}
                className={inputClass}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="os-solicitante" className={labelClass}>
                Quem solicitou
              </label>
              <input
                id="os-solicitante"
                type="text"
                value={solicitante}
                onChange={(e) => setSolicitante(e.target.value)}
                placeholder="Nome do morador"
                disabled={submitting}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="os-data" className={labelClass}>
                Data de execução
              </label>
              <input
                id="os-data"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                disabled={submitting}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="os-hora" className={labelClass}>
                Horário (HH:MM)
              </label>
              <input
                id="os-hora"
                type="text"
                inputMode="numeric"
                maxLength={5}
                value={hora}
                onChange={(e) => setHora(maskTimeValue(e.target.value))}
                placeholder="Ex: 14:30"
                disabled={submitting}
                className={`${inputClass} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="os-tipo" className={labelClass}>
                Tipo de serviço
              </label>
              <select
                id="os-tipo"
                value={tipoServico}
                onChange={(e) => setTipoServico(e.target.value)}
                disabled={submitting}
                className={inputClass}
              >
                {TIPOS_SERVICO.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="os-responsavel" className={labelClass}>
                Responsável pela manutenção
              </label>
              <select
                id="os-responsavel"
                value={usuarioResponsavel}
                onChange={(e) => setUsuarioResponsavel(e.target.value)}
                disabled={submitting}
                className={inputClass}
              >
                {responsaveis.length === 0 ? (
                  <option value="">Nenhum responsável cadastrado</option>
                ) : (
                  responsaveis.map((r) => (
                    <option key={r.usuario} value={r.usuario}>
                      {r.nome} ({r.especialidade})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="os-porteiro" className={labelClass}>
                Nome do porteiro
              </label>
              <input
                id="os-porteiro"
                type="text"
                value={nomePorteiro}
                onChange={(e) => setNomePorteiro(e.target.value)}
                placeholder="Nome do porteiro"
                disabled={submitting}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="os-descricao" className={labelClass}>
              Descrição do serviço
            </label>
            <textarea
              id="os-descricao"
              rows={3}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Descreva detalhadamente o problema encontrado..."
              disabled={submitting}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-colors resize-y min-h-[88px]"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </div>
          )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="w-full sm:w-auto h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'edit' ? 'Salvar alterações' : 'Registrar ordem'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
