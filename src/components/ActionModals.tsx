import { type FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, BellRing, CheckCircle2, Loader2, Play, Wrench, X } from 'lucide-react';
import { formatBlocoLabel, formatPtBrDateTime, isOrderLate } from '../lib/dateUtils';
import {
  BLOCOS,
  ESPECIALIDADES,
  PERFIS,
  type AdminUserRecord,
  type EditUserPayload,
  type OrderAlertItem,
  type ToastMessage,
  type UserRole,
} from '../types';

/* ── Modal genérico de confirmação (substitui window.confirm) ── */
interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  tone: 'danger' | 'success';
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  tone,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const btnStyle =
    tone === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : 'bg-emerald-600 hover:bg-emerald-700 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onCancel();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-5 sm:p-6">
        <h2
          id="confirm-modal-title"
          className="font-display text-lg font-bold text-slate-900 dark:text-white"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {description}
        </p>
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="w-full sm:w-auto h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 ${btnStyle}`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Modal alterar própria senha ── */
interface ChangePasswordModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (currentPass: string, newPass: string) => Promise<{ success: boolean; message?: string }>;
}

export function ChangePasswordModal({ open, onClose, onSubmit }: ChangePasswordModalProps) {
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setCurrPass('');
    setNewPass('');
    setFeedback(null);
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!currPass.trim() || newPass.trim().length < 4) {
      setFeedback({ ok: false, text: 'Informe a senha atual e uma nova senha (mínimo 4 caracteres).' });
      return;
    }
    setLoading(true);
    try {
      const res = await onSubmit(currPass, newPass);
      setFeedback({
        ok: res.success,
        text: res.message || (res.success ? 'Senha alterada!' : 'Erro ao alterar senha.'),
      });
      if (res.success) {
        setTimeout(onClose, 1000);
      }
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erro ao alterar senha.',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-pass-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="change-pass-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            Alterar minha senha
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <div>
            <label
              htmlFor="curr-pass"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Senha atual
            </label>
            <input
              id="curr-pass"
              type="password"
              value={currPass}
              onChange={(e) => setCurrPass(e.target.value)}
              disabled={loading}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="new-pass"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Nova senha
            </label>
            <input
              id="new-pass"
              type="password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Mínimo 4 caracteres"
              disabled={loading}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          {feedback && (
            <p
              className={`text-sm ${
                feedback.ok
                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full sm:w-auto h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar nova senha
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Modal redefinir senha de usuário (Admin — substitui window.prompt) ── */
interface ResetPasswordModalProps {
  targetUser: AdminUserRecord | null;
  onClose: () => void;
  onSubmit: (userId: number | string, newPass: string) => Promise<{ success: boolean; message?: string }>;
}

export function ResetPasswordModal({ targetUser, onClose, onSubmit }: ResetPasswordModalProps) {
  const [newPass, setNewPass] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!targetUser) return;
    setNewPass('');
    setFeedback(null);
  }, [targetUser]);

  if (!targetUser) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!targetUser) return;
    setFeedback(null);
    if (newPass.trim().length < 4) {
      setFeedback({ ok: false, text: 'A nova senha deve ter pelo menos 4 caracteres.' });
      return;
    }
    setLoading(true);
    try {
      const res = await onSubmit(targetUser.id, newPass.trim());
      setFeedback({
        ok: res.success,
        text: res.message || (res.success ? 'Senha redefinida!' : 'Erro ao redefinir.'),
      });
      if (res.success) {
        setTimeout(onClose, 900);
      }
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erro ao redefinir senha.',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-pass-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2
            id="reset-pass-title"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            Redefinir senha
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Definir nova senha de acesso para{' '}
            <strong className="text-slate-900 dark:text-white">{targetUser.nome}</strong> (
            <span className="font-mono text-xs">{targetUser.usuario}</span>).
          </p>
          <div>
            <label
              htmlFor="admin-reset-pass"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Nova senha
            </label>
            <input
              id="admin-reset-pass"
              type="password"
              autoFocus
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Mínimo 4 caracteres"
              disabled={loading}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          {feedback && (
            <p
              className={`text-sm ${
                feedback.ok
                  ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full sm:w-auto h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Redefinir
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Modal editar usuário (Admin) ── */
interface EditUserModalProps {
  targetUser: AdminUserRecord | null;
  isSelf: boolean;
  onClose: () => void;
  onSubmit: (payload: EditUserPayload) => Promise<{ success: boolean; message?: string }>;
}

export function EditUserModal({ targetUser, isSelf, onClose, onSubmit }: EditUserModalProps) {
  const [nome, setNome] = useState('');
  const [usuario, setUsuario] = useState('');
  const [perfil, setPerfil] = useState<UserRole>('Portaria');
  const [bloco, setBloco] = useState<string>(BLOCOS[0]);
  const [especialidade, setEspecialidade] = useState<string>(ESPECIALIDADES[0]);
  const [ativo, setAtivo] = useState<'Sim' | 'Não'>('Sim');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!targetUser) return;
    setError('');
    setNome(targetUser.nome || '');
    setUsuario(targetUser.usuario || '');
    setPerfil(targetUser.perfil);
    const matchedBloco =
      BLOCOS.find((b) => b.toUpperCase() === String(targetUser.bloco || '').toUpperCase()) ??
      BLOCOS[0];
    setBloco(matchedBloco);
    const matchedEsp =
      ESPECIALIDADES.find((e) => e === targetUser.especialidade) ?? ESPECIALIDADES[0];
    setEspecialidade(matchedEsp);
    setAtivo(targetUser.ativo === 'Não' ? 'Não' : 'Sim');
  }, [targetUser]);

  useEffect(() => {
    if (!targetUser) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [targetUser, loading, onClose]);

  if (!targetUser) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!targetUser) return;
    setError('');
    if (!nome.trim() || !usuario.trim()) {
      setError('Preencha nome completo e nome de usuário.');
      return;
    }

    setLoading(true);
    try {
      const res = await onSubmit({
        id: targetUser.id,
        nome: nome.trim(),
        usuario: usuario.trim(),
        perfil,
        bloco,
        especialidade,
        ativo: isSelf ? 'Sim' : ativo,
      });
      if (res.success) {
        onClose();
      } else {
        setError(res.message || 'Não foi possível atualizar o usuário.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar usuário.');
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-sm text-slate-900 dark:text-slate-100 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:bg-slate-100 dark:disabled:bg-slate-800/60 disabled:text-slate-500';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/60 backdrop-blur-[1px]"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-user-title"
    >
      <div className="w-full max-w-lg max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div>
            <h2
              id="edit-user-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Editar usuário
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
              ID #{targetUser.id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Fechar"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0" noValidate>
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="eu-nome" className={labelClass}>
                Nome completo
              </label>
              <input
                id="eu-nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                disabled={loading}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="eu-login" className={labelClass}>
                Usuário (login)
              </label>
              <input
                id="eu-login"
                type="text"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                disabled={loading}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="eu-perfil" className={labelClass}>
                Perfil
              </label>
              <select
                id="eu-perfil"
                value={perfil}
                onChange={(e) => setPerfil(e.target.value as UserRole)}
                disabled={loading || isSelf}
                className={inputClass}
              >
                {PERFIS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {perfil === 'Portaria' && (
              <div>
                <label htmlFor="eu-bloco" className={labelClass}>
                  Bloco da portaria
                </label>
                <select
                  id="eu-bloco"
                  value={bloco}
                  onChange={(e) => setBloco(e.target.value)}
                  disabled={loading}
                  className={inputClass}
                >
                  {BLOCOS.map((b) => (
                    <option key={b} value={b}>
                      {formatBlocoLabel(b)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {perfil === 'Responsavel' && (
              <div>
                <label htmlFor="eu-esp" className={labelClass}>
                  Especialidade
                </label>
                <select
                  id="eu-esp"
                  value={especialidade}
                  onChange={(e) => setEspecialidade(e.target.value)}
                  disabled={loading}
                  className={inputClass}
                >
                  {ESPECIALIDADES.map((esp) => (
                    <option key={esp} value={esp}>
                      {esp}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="eu-ativo" className={labelClass}>
                Status da conta
              </label>
              <select
                id="eu-ativo"
                value={ativo}
                onChange={(e) => setAtivo(e.target.value === 'Não' ? 'Não' : 'Sim')}
                disabled={loading || isSelf}
                className={inputClass}
              >
                <option value="Sim">Ativo</option>
                <option value="Não">Inativo</option>
              </select>
            </div>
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

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 sm:gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-slate-800 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="w-full sm:w-auto h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Modal de alerta em tempo real (Nova OS / Executando Serviço / OS Concluída) ── */
interface OrderAlertModalProps {
  item: OrderAlertItem | null;
  remainingCount: number;
  onAcknowledge: () => void;
  onStartFromAlert?: (order: OrderAlertItem['order']) => void;
}

export function OrderAlertModal({
  item,
  remainingCount,
  onAcknowledge,
  onStartFromAlert,
}: OrderAlertModalProps) {
  if (!item) return null;

  const { kind, order } = item;
  const isCompleted = kind === 'completed';
  const isStarted = kind === 'started';
  const isLate = kind === 'new' && isOrderLate(order);

  const frameBorder = isCompleted
    ? 'border-emerald-500 dark:border-emerald-600'
    : isStarted
      ? 'border-blue-600 dark:border-blue-500'
      : isLate
        ? 'border-red-600 dark:border-red-500'
        : 'border-amber-500 dark:border-amber-500';

  const headerStyle = isCompleted
    ? 'bg-emerald-600 dark:bg-emerald-700 text-white'
    : isStarted
      ? 'bg-blue-600 dark:bg-blue-700 text-white'
      : isLate
        ? 'bg-red-600 dark:bg-red-700 text-white'
        : 'bg-amber-600 dark:bg-amber-700 text-white';

  const bodySurface = isCompleted
    ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
    : isStarted
      ? 'bg-blue-50/40 dark:bg-blue-950/20'
      : isLate
        ? 'bg-red-50/40 dark:bg-red-950/20'
        : 'bg-amber-50/40 dark:bg-amber-950/15';

  const buttonStyle = isCompleted
    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
    : isStarted
      ? 'bg-blue-600 hover:bg-blue-700 text-white'
      : isLate
        ? 'bg-red-600 hover:bg-red-700 text-white'
        : 'bg-amber-600 hover:bg-amber-700 text-white';

  const heading = isCompleted
    ? 'Serviço concluído!'
    : isStarted
      ? 'Executando serviço'
      : isLate
        ? 'Nova ordem recebida (Atrasada)'
        : 'Nova ordem de serviço recebida';

  const subtitle = isCompleted
    ? `Baixa registrada por ${order.nomeResponsavel}.`
    : isStarted
      ? `${order.nomeResponsavel} abriu a OS e está executando o serviço.`
      : `Solicitação aberta pelo bloco ${formatBlocoLabel(order.bloco)} para você.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-[2px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="os-alert-title"
    >
      <div
        className={`w-full max-w-lg max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 border-t-2 sm:border-2 ${frameBorder} rounded-t-2xl sm:rounded-xl shadow-2xl overflow-hidden`}
      >
        <div
          className={`px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0 ${headerStyle}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            {isCompleted ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            ) : isStarted ? (
              <Wrench className="h-5 w-5 shrink-0" />
            ) : isLate ? (
              <AlertTriangle className="h-5 w-5 shrink-0" />
            ) : (
              <BellRing className="h-5 w-5 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 id="os-alert-title" className="font-display text-sm sm:text-base font-bold leading-snug">
                {heading}
              </h2>
              <p className="text-xs text-white/90 leading-snug">{subtitle}</p>
            </div>
          </div>
          {remainingCount > 1 && (
            <span className="font-mono tabular-nums text-xs font-semibold text-white/95 shrink-0">
              1 / {remainingCount}
            </span>
          )}
        </div>

        <div className={`flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 ${bodySurface}`}>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Número da OS</dt>
              <dd className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                {order.numeroOS}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Bloco / Apto</dt>
              <dd className="font-semibold text-slate-900 dark:text-white">
                {formatBlocoLabel(order.bloco)} — Apto {order.apartamento}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Abertura</dt>
              <dd className="font-mono tabular-nums text-xs text-slate-700 dark:text-slate-300">
                {formatPtBrDateTime(order.dataAbertura, true)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">
                {isCompleted ? 'Concluída em' : 'Data/hora prevista'}
              </dt>
              <dd
                className={`font-mono tabular-nums text-xs font-semibold ${
                  isCompleted
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : isStarted
                      ? 'text-blue-700 dark:text-blue-300'
                      : isLate
                        ? 'text-red-700 dark:text-red-300'
                        : 'text-slate-900 dark:text-white'
                }`}
              >
                {isCompleted
                  ? formatPtBrDateTime(order.dataConclusao, true)
                  : formatPtBrDateTime(order.dataExecucao, false)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Solicitante</dt>
              <dd className="text-slate-800 dark:text-slate-200">{order.solicitante}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Tipo de serviço</dt>
              <dd className="text-slate-800 dark:text-slate-200">{order.tipoServico}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Responsável</dt>
              <dd className="text-slate-800 dark:text-slate-200 font-medium">
                {order.nomeResponsavel}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500 dark:text-slate-400">Porteiro</dt>
              <dd className="text-slate-800 dark:text-slate-200">{order.nomePorteiro}</dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Descrição do serviço</p>
            <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
              {order.descricao}
            </p>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3.5 sm:py-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400 text-center sm:text-left">
            {remainingCount > 1
              ? `Mais ${remainingCount - 1} ${remainingCount - 1 === 1 ? 'aviso pendente' : 'avisos pendentes'}`
              : 'Clique em Ciente para silenciar o alerta'}
          </span>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {kind === 'new' && onStartFromAlert && (
              <button
                type="button"
                onClick={() => onStartFromAlert(order)}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                Iniciar serviço
              </button>
            )}
            <button
              type="button"
              onClick={onAcknowledge}
              className={`h-10 px-5 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${buttonStyle}`}
            >
              {remainingCount > 1 ? 'Ciente (próximo)' : 'Ciente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Toasts ── */
interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[max(4rem,calc(3.5rem+env(safe-area-inset-bottom)))] right-3 left-3 sm:right-4 sm:left-auto z-50 flex flex-col gap-2 sm:w-96 pointer-events-none no-print"
    >
      {toasts.map((t) => {
        const toneClass =
          t.tone === 'error'
            ? 'bg-red-700 text-white border-red-800'
            : t.tone === 'success'
              ? 'bg-emerald-700 text-white border-emerald-800'
              : 'bg-slate-900 dark:bg-slate-800 text-white border-slate-800 dark:border-slate-700';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start justify-between gap-3 px-4 py-3 rounded-lg border shadow-lg text-sm ${toneClass}`}
          >
            <span className="leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Fechar notificação"
              className="text-white/75 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
