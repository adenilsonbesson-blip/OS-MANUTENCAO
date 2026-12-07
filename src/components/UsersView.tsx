import { type FormEvent, useMemo, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { formatBlocoLabel } from '../lib/dateUtils';
import {
  BLOCOS,
  ESPECIALIDADES,
  PERFIS,
  type AdminUserRecord,
  type CreateUserPayload,
  type UserRole,
} from '../types';

interface UsersViewProps {
  currentUserId: number | string;
  users: AdminUserRecord[];
  loading: boolean;
  onRefresh: () => void;
  onCreateUser: (payload: CreateUserPayload) => Promise<{ success: boolean; message?: string }>;
  onToggleStatus: (user: AdminUserRecord) => Promise<void>;
  onOpenEditUser: (user: AdminUserRecord) => void;
  onOpenDeleteUser: (user: AdminUserRecord) => void;
  onOpenResetPassword: (user: AdminUserRecord) => void;
}

export function UsersView({
  currentUserId,
  users,
  loading,
  onRefresh,
  onCreateUser,
  onToggleStatus,
  onOpenEditUser,
  onOpenDeleteUser,
  onOpenResetPassword,
}: UsersViewProps) {
  const [nome, setNome] = useState('');
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [perfil, setPerfil] = useState<UserRole>('Portaria');
  const [bloco, setBloco] = useState<string>(BLOCOS[0]);
  const [especialidade, setEspecialidade] = useState<string>(ESPECIALIDADES[0]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [togglingId, setTogglingId] = useState<number | string | null>(null);
  const [search, setSearch] = useState('');

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      [u.nome, u.usuario, u.perfil, u.bloco, u.especialidade].some((v) =>
        String(v || '').toLowerCase().includes(q),
      ),
    );
  }, [users, search]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!nome.trim() || !usuario.trim() || !senha.trim()) {
      setFeedback({ ok: false, text: 'Preencha nome completo, usuário e senha.' });
      return;
    }
    if (senha.trim().length < 4) {
      setFeedback({ ok: false, text: 'A senha deve ter pelo menos 4 caracteres.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await onCreateUser({
        nome: nome.trim(),
        usuario: usuario.trim(),
        senha: senha.trim(),
        perfil,
        bloco,
        especialidade,
      });
      if (res.success) {
        setFeedback({ ok: true, text: res.message || 'Usuário cadastrado com sucesso!' });
        setNome('');
        setUsuario('');
        setSenha('');
      } else {
        setFeedback({ ok: false, text: res.message || 'Erro ao cadastrar usuário.' });
      }
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Erro ao cadastrar usuário.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(u: AdminUserRecord) {
    setTogglingId(u.id);
    try {
      await onToggleStatus(u);
    } finally {
      setTogglingId(null);
    }
  }

  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-colors';
  const labelClass = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Formulário de novo usuário */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-6">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Cadastrar novo usuário
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Defina o perfil de acesso para portarias, responsáveis técnicos ou administradores.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="u-nome" className={labelClass}>
                Nome completo
              </label>
              <input
                id="u-nome"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: João Silva"
                disabled={submitting}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="u-login" className={labelClass}>
                Usuário (login)
              </label>
              <input
                id="u-login"
                type="text"
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="Ex: portaria_guarapari"
                disabled={submitting}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="u-senha" className={labelClass}>
                Senha inicial
              </label>
              <input
                id="u-senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder="Mínimo 4 caracteres"
                disabled={submitting}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="u-perfil" className={labelClass}>
                Perfil
              </label>
              <select
                id="u-perfil"
                value={perfil}
                onChange={(e) => setPerfil(e.target.value as UserRole)}
                disabled={submitting}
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
                <label htmlFor="u-bloco" className={labelClass}>
                  Bloco da portaria
                </label>
                <select
                  id="u-bloco"
                  value={bloco}
                  onChange={(e) => setBloco(e.target.value)}
                  disabled={submitting}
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
                <label htmlFor="u-esp" className={labelClass}>
                  Especialidade
                </label>
                <select
                  id="u-esp"
                  value={especialidade}
                  onChange={(e) => setEspecialidade(e.target.value)}
                  disabled={submitting}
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
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <div className="text-sm min-h-[20px]">
              {feedback && (
                <span
                  role={feedback.ok ? 'status' : 'alert'}
                  className={
                    feedback.ok
                      ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                      : 'text-red-600 dark:text-red-400'
                  }
                >
                  {feedback.text}
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Cadastrar usuário
            </button>
          </div>
        </form>
      </section>

      {/* Tabela de usuários cadastrados */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Usuários cadastrados
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
              {users.length} {users.length === 1 ? 'conta registrada' : 'contas registradas'}
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 min-w-0 sm:w-64">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar usuários..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Atualizar lista de usuários"
              className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Atualizar</span>
            </button>
          </div>
        </div>

        {loading && users.length === 0 ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="px-5 py-4 flex items-center gap-4 animate-pulse">
                <div className="h-4 w-8 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-4 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-4 flex-1 bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            ))}
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhum usuário encontrado.
          </div>
        ) : (
          <>
            {/* Cards responsivos no celular e tablet */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 sm:p-5 bg-slate-50/70 dark:bg-slate-950/40 lg:hidden">
              {filteredUsers.map((u) => {
                const isActive = u.ativo === 'Sim';
                const detail =
                  u.perfil === 'Portaria'
                    ? formatBlocoLabel(u.bloco)
                    : u.perfil === 'Responsavel'
                      ? u.especialidade
                      : 'Todos os blocos';
                const isBusy = togglingId === u.id;
                const isSelf = Number(u.id) === Number(currentUserId);

                return (
                  <article
                    key={u.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2 min-w-0">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {u.nome}
                        </h3>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          @{u.usuario} · #{u.id}
                        </p>
                      </div>
                      <div className="shrink-0">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Ativo
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Inativo
                          </span>
                        )}
                      </div>
                    </div>

                    <dl className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs">
                      <div className="min-w-0">
                        <dt className="text-slate-500 dark:text-slate-400">Perfil</dt>
                        <dd className="text-slate-900 dark:text-slate-100 font-medium truncate mt-0.5">
                          {u.perfil === 'Responsavel' ? 'Responsável' : u.perfil}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-slate-500 dark:text-slate-400">Vínculo</dt>
                        <dd className="text-slate-800 dark:text-slate-200 truncate mt-0.5">
                          {detail}
                        </dd>
                      </div>
                    </dl>

                    <div className="flex items-center gap-1.5 flex-wrap pt-2.5 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => onOpenEditUser(u)}
                        className="flex-1 inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggle(u)}
                        disabled={isBusy || isSelf}
                        className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                      >
                        {isBusy ? '...' : isActive ? 'Desativar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenResetPassword(u)}
                        className="inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Senha
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenDeleteUser(u)}
                        disabled={isSelf}
                        aria-label={`Excluir ${u.nome}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/60 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Tabela compacta no PC */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-3 pl-5 pr-3 whitespace-nowrap">ID</th>
                    <th className="py-3 px-3 whitespace-nowrap">Nome</th>
                    <th className="py-3 px-3 whitespace-nowrap">Usuário</th>
                    <th className="py-3 px-3 whitespace-nowrap">Perfil</th>
                    <th className="py-3 px-3 whitespace-nowrap">Bloco / Especialidade</th>
                    <th className="py-3 px-3 whitespace-nowrap">Status</th>
                    <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 text-sm">
                  {filteredUsers.map((u) => {
                    const isActive = u.ativo === 'Sim';
                    const detail =
                      u.perfil === 'Portaria'
                        ? formatBlocoLabel(u.bloco)
                        : u.perfil === 'Responsavel'
                          ? u.especialidade
                          : 'Todos os blocos';
                    const isBusy = togglingId === u.id;

                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 pl-5 pr-3 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {u.id}
                        </td>
                        <td className="py-3.5 px-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                          {u.nome}
                        </td>
                        <td className="py-3.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {u.usuario}
                        </td>
                        <td className="py-3.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {u.perfil === 'Responsavel' ? 'Responsável' : u.perfil}
                        </td>
                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {detail}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          {isActive ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Ativo
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Inativo
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenEditUser(u)}
                              title="Editar usuário"
                              aria-label={`Editar ${u.nome}`}
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggle(u)}
                              disabled={isBusy || Number(u.id) === Number(currentUserId)}
                              className="h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              {isBusy ? '...' : isActive ? 'Desativar' : 'Ativar'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenResetPassword(u)}
                              title="Redefinir senha"
                              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                              Senha
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenDeleteUser(u)}
                              disabled={Number(u.id) === Number(currentUserId)}
                              title={
                                Number(u.id) === Number(currentUserId)
                                  ? 'Não é possível excluir o próprio usuário'
                                  : 'Excluir usuário'
                              }
                              aria-label={`Excluir ${u.nome}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-700 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/60 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
