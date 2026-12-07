import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  LayoutGrid,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  exportOrdersToCsv,
  formatBlocoLabel,
  formatPtBrDateTime,
  isOrderExecuting,
  isOrderLate,
} from '../lib/dateUtils';
import {
  BLOCOS,
  TIPOS_SERVICO,
  type AuthUser,
  type ServiceOrder,
  type StatusFilter,
} from '../types';
import { StatusIndicator } from './StatusIndicator';

interface OrdersViewProps {
  user: AuthUser;
  orders: ServiceOrder[];
  loading: boolean;
  refreshing: boolean;
  error: string;
  lastUpdated: string;
  blocoFilter: string;
  onBlocoFilterChange: (bloco: string) => void;
  onRefresh: () => void;
  onOpenNewOrder: () => void;
  onViewOrder: (order: ServiceOrder) => void;
  onEditOrder: (order: ServiceOrder) => void;
  onDeleteOrder: (order: ServiceOrder) => void;
  onStartOrder: (order: ServiceOrder) => void;
  onCompleteOrder: (order: ServiceOrder) => void;
}

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'Todos', label: 'Todas' },
  { value: 'Em Aberto', label: 'Em Aberto' },
  { value: 'Executando Serviço', label: 'Executando' },
  { value: 'Atrasado', label: 'Atrasadas' },
  { value: 'Executado', label: 'Executadas' },
];

export function OrdersView({
  user,
  orders,
  loading,
  refreshing,
  error,
  lastUpdated,
  blocoFilter,
  onBlocoFilterChange,
  onRefresh,
  onOpenNewOrder,
  onViewOrder,
  onEditOrder,
  onDeleteOrder,
  onStartOrder,
  onCompleteOrder,
}: OrdersViewProps) {
  const [search, setSearch] = useState('');
  const [tipoFilter, setTipoFilter] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const isAdmin = user.perfil === 'Administrador';
  const canManage = user.perfil === 'Administrador' || user.perfil === 'Portaria';
  const canCompleteAny = user.perfil === 'Administrador' || user.perfil === 'Responsavel';

  const metrics = useMemo(() => {
    const total = orders.length;
    let open = 0;
    let executing = 0;
    let late = 0;
    let done = 0;
    for (const o of orders) {
      if (o.status === 'Executado') {
        done += 1;
      } else if (isOrderExecuting(o)) {
        executing += 1;
      } else {
        open += 1;
        if (isOrderLate(o)) late += 1;
      }
    }
    const rate = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, open, executing, late, done, rate };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const isDone = o.status === 'Executado';
      const isExec = isOrderExecuting(o);
      const isLate = isOrderLate(o);

      let matchStatus = true;
      if (statusFilter === 'Em Aberto') matchStatus = !isDone && !isExec;
      else if (statusFilter === 'Executando Serviço') matchStatus = isExec;
      else if (statusFilter === 'Atrasado') matchStatus = isLate;
      else if (statusFilter === 'Executado') matchStatus = isDone;

      const matchTipo = tipoFilter === 'Todos' || o.tipoServico === tipoFilter;
      const matchQuery =
        !q ||
        [
          o.numeroOS,
          o.apartamento,
          o.solicitante,
          o.descricao,
          o.nomeResponsavel,
          o.nomePorteiro,
          o.bloco,
          o.tipoServico,
        ].some((v) => String(v || '').toLowerCase().includes(q));

      return matchStatus && matchTipo && matchQuery;
    });
  }, [orders, search, tipoFilter, statusFilter]);

  const hasActiveFilters =
    search.trim() !== '' ||
    tipoFilter !== 'Todos' ||
    statusFilter !== 'Todos' ||
    (isAdmin && blocoFilter !== 'Todos');

  function resetFilters() {
    setSearch('');
    setTipoFilter('Todos');
    setStatusFilter('Todos');
    if (isAdmin && blocoFilter !== 'Todos') {
      onBlocoFilterChange('Todos');
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Faixa de KPIs — elevação única, divisórias hairline perfeitas em celular, tablet e PC */}
      <section
        aria-label="Resumo das ordens de serviço"
        className="grid grid-cols-2 sm:grid-cols-6 lg:grid-cols-5 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setStatusFilter('Todos')}
          className={`sm:col-span-2 lg:col-span-1 p-3.5 sm:p-5 text-left transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/80 ${
            statusFilter === 'Todos'
              ? 'bg-slate-50 dark:bg-slate-800/60'
              : 'bg-white dark:bg-slate-900'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total de ordens
          </span>
          <div className="mt-1.5 sm:mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
            {loading ? '—' : metrics.total}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {isAdmin && blocoFilter !== 'Todos'
              ? `Bloco ${formatBlocoLabel(blocoFilter)}`
              : user.perfil === 'Portaria'
                ? `Bloco ${formatBlocoLabel(user.bloco)}`
                : 'Todos os registros'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Em Aberto')}
          className={`sm:col-span-2 lg:col-span-1 p-3.5 sm:p-5 text-left transition-colors cursor-pointer hover:bg-amber-50/40 dark:hover:bg-slate-800/80 ${
            statusFilter === 'Em Aberto'
              ? 'bg-amber-50 dark:bg-amber-950/35'
              : 'bg-white dark:bg-slate-900'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Em aberto</span>
          <div className="mt-1.5 sm:mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight text-amber-700 dark:text-amber-400">
            {loading ? '—' : metrics.open}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Aguardando início
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Executando Serviço')}
          className={`sm:col-span-2 lg:col-span-1 p-3.5 sm:p-5 text-left transition-colors cursor-pointer hover:bg-blue-50/40 dark:hover:bg-slate-800/80 ${
            statusFilter === 'Executando Serviço'
              ? 'bg-blue-50 dark:bg-blue-950/35'
              : 'bg-white dark:bg-slate-900'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Executando
          </span>
          <div className="mt-1.5 sm:mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight text-blue-700 dark:text-blue-400">
            {loading ? '—' : metrics.executing}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Em atendimento
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Atrasado')}
          className={`sm:col-span-3 lg:col-span-1 p-3.5 sm:p-5 text-left transition-colors cursor-pointer hover:bg-red-50/40 dark:hover:bg-slate-800/80 ${
            statusFilter === 'Atrasado'
              ? 'bg-red-50 dark:bg-red-950/35'
              : 'bg-white dark:bg-slate-900'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Atrasadas</span>
          <div
            className={`mt-1.5 sm:mt-2 font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight ${
              metrics.late > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {loading ? '—' : metrics.late}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Prazo ultrapassado
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('Executado')}
          className={`col-span-2 sm:col-span-3 lg:col-span-1 p-3.5 sm:p-5 text-left transition-colors cursor-pointer hover:bg-emerald-50/40 dark:hover:bg-slate-800/80 ${
            statusFilter === 'Executado'
              ? 'bg-emerald-50 dark:bg-emerald-950/35'
              : 'bg-white dark:bg-slate-900'
          }`}
        >
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Executadas</span>
          <div className="mt-1.5 sm:mt-2 flex items-baseline gap-2">
            <span className="font-mono tabular-nums text-2xl sm:text-3xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-400">
              {loading ? '—' : metrics.done}
            </span>
            {!loading && metrics.total > 0 && (
              <span className="font-mono tabular-nums text-xs font-medium text-slate-500 dark:text-slate-400">
                {metrics.rate}%
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            Taxa de conclusão
          </p>
        </button>
      </section>

      {/* Container principal da lista */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {/* Barra de controles e filtros */}
        <div className="p-3.5 sm:p-5 border-b border-slate-200 dark:border-slate-800 space-y-3 sm:space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Abas segmentadas de status */}
            <div
              role="tablist"
              aria-label="Filtrar por status"
              className="flex items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg overflow-x-auto no-scrollbar w-full lg:w-auto"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.value)}
                    className={`flex-1 lg:flex-none px-3 py-2 sm:py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Ações da barra */}
            <div className="flex items-center justify-between sm:justify-end gap-2 flex-wrap">
              {lastUpdated && (
                <span className="text-[11px] sm:text-xs text-slate-400 dark:text-slate-500 font-mono tabular-nums sm:mr-1 whitespace-nowrap">
                  Sinc. {lastUpdated}
                </span>
              )}

              <div className="flex items-center gap-2">
                <div className="hidden lg:inline-flex items-center p-0.5 border border-slate-200 dark:border-slate-700 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setViewMode('table')}
                    aria-label="Visualizar em tabela"
                    title="Visualizar em tabela"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
                      viewMode === 'table'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Table2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Visualizar em grade"
                    title="Visualizar em grade"
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors cursor-pointer ${
                      viewMode === 'grid'
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => exportOrdersToCsv(filteredOrders)}
                  disabled={filteredOrders.length === 0}
                  aria-label="Exportar CSV"
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">CSV</span>
                  <span className="hidden sm:inline">Exportar CSV</span>
                </button>

                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
                  Atualizar
                </button>
              </div>
            </div>
          </div>

          {/* Linha de busca e selects */}
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por Nº OS, apto, solicitante ou descrição..."
                className="w-full h-10 pl-9 pr-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 text-base sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-colors"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 h-7 w-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:flex sm:flex-nowrap gap-2.5">
              {isAdmin && (
                <select
                  aria-label="Filtrar por bloco"
                  value={blocoFilter}
                  onChange={(e) => onBlocoFilterChange(e.target.value)}
                  className="w-full sm:w-auto sm:min-w-[155px] min-w-0 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none cursor-pointer"
                >
                  <option value="Todos">Todos os blocos</option>
                  {BLOCOS.map((b) => (
                    <option key={b} value={b}>
                      {formatBlocoLabel(b)}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Filtrar por tipo de serviço"
                value={tipoFilter}
                onChange={(e) => setTipoFilter(e.target.value)}
                className="w-full sm:w-auto sm:min-w-[155px] min-w-0 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-base sm:text-sm text-slate-700 dark:text-slate-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none cursor-pointer"
              >
                <option value="Todos">Todos os tipos</option>
                {TIPOS_SERVICO.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 sm:border-transparent text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Limpar filtros
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Erro */}
        {error && (
          <div className="px-5 py-3.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 flex items-center justify-between gap-4 text-sm text-red-700 dark:text-red-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={onRefresh}
              className="font-semibold underline underline-offset-2 whitespace-nowrap cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loading ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="px-5 py-4 flex items-center gap-4 animate-pulse">
                <div className="h-4 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-4 w-28 bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-4 flex-1 bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
              </div>
            ))}
          </div>
        ) : filteredOrders.length === 0 ? (
          /* Estado vazio */
          <div className="px-6 py-16 text-center">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {hasActiveFilters
                ? 'Nenhuma ordem corresponde aos filtros'
                : 'Nenhuma ordem de serviço registrada'}
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {hasActiveFilters
                ? 'Ajuste a busca ou remova algum filtro para visualizar outros chamados.'
                : canManage
                  ? 'Quando uma nova ordem for aberta pela portaria ou administração, ela aparecerá aqui.'
                  : 'Você não possui ordens de serviço atribuídas no momento.'}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Limpar filtros
                </button>
              ) : canManage ? (
                <button
                  type="button"
                  onClick={onOpenNewOrder}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Abrir primeira ordem
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            {/* Tabela compacta (PC quando viewMode === 'table') */}
            {viewMode === 'table' && (
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      <th className="py-3 pl-5 pr-3 whitespace-nowrap">Nº OS</th>
                      <th className="py-3 px-3 whitespace-nowrap">Abertura</th>
                      <th className="py-3 px-3 whitespace-nowrap">Bloco / Apto</th>
                      <th className="py-3 px-3 whitespace-nowrap">Solicitante</th>
                      <th className="py-3 px-3 whitespace-nowrap">Prev. execução</th>
                      <th className="py-3 px-3">Serviço</th>
                      <th className="py-3 px-3 whitespace-nowrap">Equipe</th>
                      <th className="py-3 px-3 whitespace-nowrap">Status</th>
                      <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 text-sm">
                    {filteredOrders.map((o) => {
                      const isDone = o.status === 'Executado';
                      const isExec = isOrderExecuting(o);
                      const isLate = isOrderLate(o);
                      const canStart = !isDone && !isExec && canCompleteAny;
                      const canComplete = !isDone && canCompleteAny;

                      const rowBg = isDone
                        ? 'bg-emerald-50/55 dark:bg-emerald-950/20 hover:bg-emerald-50 dark:hover:bg-emerald-950/35'
                        : isExec
                          ? 'bg-blue-50/75 dark:bg-blue-950/25 hover:bg-blue-100/70 dark:hover:bg-blue-950/40'
                          : isLate
                            ? 'bg-red-50/75 dark:bg-red-950/30 hover:bg-red-100/70 dark:hover:bg-red-950/45'
                            : 'bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-100/70 dark:hover:bg-amber-950/35';

                      return (
                        <tr
                          key={o.numeroOS}
                          onClick={() => onViewOrder(o)}
                          className={`${rowBg} transition-colors cursor-pointer align-top`}
                        >
                          <td className="py-3.5 pl-5 pr-3 font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {o.numeroOS}
                          </td>
                          <td className="py-3.5 px-3 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {formatPtBrDateTime(o.dataAbertura, true)}
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {formatBlocoLabel(o.bloco)}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              Apto {o.apartamento}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {o.solicitante}
                          </td>
                          <td
                            className={`py-3.5 px-3 font-mono tabular-nums text-xs whitespace-nowrap ${
                              isLate
                                ? 'font-semibold text-red-700 dark:text-red-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {formatPtBrDateTime(o.dataExecucao, false)}
                          </td>
                          <td className="py-3.5 px-3 max-w-xs">
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {o.tipoServico}
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                              {o.descricao}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                              {o.nomeResponsavel}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Portaria: {o.nomePorteiro}
                            </div>
                          </td>
                          <td className="py-3.5 px-3 whitespace-nowrap">
                            <StatusIndicator order={o} showCompletionTime />
                          </td>
                          <td
                            className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center justify-end gap-1">
                              {canStart && (
                                <button
                                  type="button"
                                  onClick={() => onStartOrder(o)}
                                  title="Marcar como Executando Serviço"
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Play className="h-3 w-3" />
                                  Iniciar
                                </button>
                              )}
                              {canComplete && (
                                <button
                                  type="button"
                                  onClick={() => onCompleteOrder(o)}
                                  title="Dar baixa na ordem"
                                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Baixa
                                </button>
                              )}
                              {canManage && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onEditOrder(o)}
                                    aria-label={`Editar ${o.numeroOS}`}
                                    title="Editar ordem"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteOrder(o)}
                                    aria-label={`Excluir ${o.numeroOS}`}
                                    title="Excluir ordem"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-red-100 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              {!canComplete && !canManage && (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Lista em grade (sempre no celular e tablet; também no PC quando viewMode === 'grid') */}
            <div
              className={`${
                viewMode === 'grid' ? 'grid' : 'grid lg:hidden'
              } grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 p-3.5 sm:p-5 bg-slate-50/70 dark:bg-slate-950/40`}
            >
              {filteredOrders.map((o) => {
                const isDone = o.status === 'Executado';
                const isExec = isOrderExecuting(o);
                const isLate = isOrderLate(o);
                const canStart = !isDone && !isExec && canCompleteAny;
                const canComplete = !isDone && canCompleteAny;

                const cardTheme = isDone
                  ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-300/90 dark:border-emerald-800/70 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/45'
                  : isExec
                    ? 'bg-blue-50/90 dark:bg-blue-950/30 border-blue-300/90 dark:border-blue-800/70 hover:bg-blue-100/70 dark:hover:bg-blue-950/45'
                    : isLate
                      ? 'bg-red-50/95 dark:bg-red-950/35 border-red-300/90 dark:border-red-800/70 hover:bg-red-100/75 dark:hover:bg-red-950/50'
                      : 'bg-amber-50/90 dark:bg-amber-950/25 border-amber-300/90 dark:border-amber-800/70 hover:bg-amber-100/70 dark:hover:bg-amber-950/40';

                const dividerTone = isDone
                  ? 'border-emerald-200/80 dark:border-emerald-800/50'
                  : isExec
                    ? 'border-blue-200/80 dark:border-blue-800/50'
                    : isLate
                      ? 'border-red-200/80 dark:border-red-800/50'
                      : 'border-amber-200/80 dark:border-amber-800/50';

                return (
                  <article
                    key={o.numeroOS}
                    onClick={() => onViewOrder(o)}
                    className={`${cardTheme} rounded-xl border p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4 transition-colors cursor-pointer min-w-0`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-2.5 flex-wrap">
                        <div className="min-w-0">
                          <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                            {o.numeroOS}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {formatBlocoLabel(o.bloco)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">Apto {o.apartamento}</span>
                            <span aria-hidden="true">·</span>
                            <span>{o.tipoServico}</span>
                          </div>
                        </div>
                        <div className="shrink-0">
                          <StatusIndicator order={o} />
                        </div>
                      </div>

                      <p className="mt-3 text-sm text-slate-800 dark:text-slate-200 line-clamp-3 leading-relaxed">
                        {o.descricao}
                      </p>

                      <dl
                        className={`mt-4 pt-3 border-t ${dividerTone} grid grid-cols-2 gap-x-3 gap-y-2 text-xs`}
                      >
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Solicitante</dt>
                          <dd className="text-slate-900 dark:text-slate-100 font-medium truncate">
                            {o.solicitante}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">
                            {isDone ? 'Concluída em' : 'Prev. execução'}
                          </dt>
                          <dd
                            className={`font-mono tabular-nums truncate ${
                              isDone
                                ? 'font-medium text-emerald-800 dark:text-emerald-300'
                                : isLate
                                  ? 'font-semibold text-red-700 dark:text-red-300'
                                  : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {isDone
                              ? formatPtBrDateTime(o.dataConclusao, true)
                              : formatPtBrDateTime(o.dataExecucao, false)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Responsável</dt>
                          <dd className="text-slate-800 dark:text-slate-200 truncate">
                            {o.nomeResponsavel}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Porteiro</dt>
                          <dd className="text-slate-800 dark:text-slate-200 truncate">
                            {o.nomePorteiro}
                          </dd>
                        </div>
                      </dl>
                    </div>

                    {(canStart || canComplete || canManage) && (
                      <div
                        className={`flex items-center justify-end gap-2 flex-wrap pt-3 border-t ${dividerTone}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {canStart && (
                          <button
                            type="button"
                            onClick={() => onStartOrder(o)}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Play className="h-3.5 w-3.5" />
                            Iniciar
                          </button>
                        )}
                        {canComplete && (
                          <button
                            type="button"
                            onClick={() => onCompleteOrder(o)}
                            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Dar baixa
                          </button>
                        )}
                        {canManage && (
                          <div className="inline-flex items-center gap-2 ml-auto">
                            <button
                              type="button"
                              onClick={() => onEditOrder(o)}
                              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteOrder(o)}
                              className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white/80 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:bg-red-100 dark:hover:bg-red-950/60 hover:text-red-700 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 transition-colors cursor-pointer"
                              aria-label={`Excluir ${o.numeroOS}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </>
        )}

        {/* Rodapé discreto com contagem */}
        {!loading && filteredOrders.length > 0 && (
          <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">
              Exibindo {filteredOrders.length} de {orders.length}{' '}
              {orders.length === 1 ? 'ordem' : 'ordens'}
            </span>
            <span className="hidden sm:inline">Clique em uma ordem para ver detalhes</span>
          </div>
        )}
      </section>
    </div>
  );
}
