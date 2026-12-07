import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  KeyRound,
  LogOut,
  Menu,
  Moon,
  Plus,
  Sun,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { formatBlocoLabel } from '../lib/dateUtils';
import type { AppNotification, AuthUser } from '../types';

export type ActiveTab = 'orders' | 'users';

interface SidebarLayoutProps {
  user: AuthUser;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenNewOrder: () => void;
  onOpenPasswordModal: () => void;
  onLogout: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  soundMuted: boolean;
  onToggleSound: () => void;
  openCount: number;
  lateCount: number;
  notifications: AppNotification[];
  onSelectNotification: (notification: AppNotification) => void;
  onMarkAllRead: () => void;
  onClearNotifications: () => void;
  children: ReactNode;
}

export function SidebarLayout({
  user,
  activeTab,
  onSelectTab,
  onOpenNewOrder,
  onOpenPasswordModal,
  onLogout,
  darkMode,
  onToggleDarkMode,
  soundMuted,
  onToggleSound,
  openCount,
  lateCount,
  notifications,
  onSelectNotification,
  onMarkAllRead,
  onClearNotifications,
  children,
}: SidebarLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const bellWrapRef = useRef<HTMLDivElement | null>(null);
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (!bellOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (bellWrapRef.current && !bellWrapRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [bellOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [mobileMenuOpen]);
  const canCreateOrder = user.perfil === 'Administrador' || user.perfil === 'Portaria';
  const isAdmin = user.perfil === 'Administrador';

  const roleSubtitle =
    user.perfil === 'Portaria'
      ? `Portaria · ${formatBlocoLabel(user.bloco)}`
      : user.perfil === 'Responsavel'
        ? `Manutenção · ${user.especialidade}`
        : 'Administrador Geral';

  const breadcrumbCurrent =
    activeTab === 'users'
      ? 'Gerenciar Usuários'
      : user.perfil === 'Administrador'
        ? 'Painel Geral de Ordens'
        : user.perfil === 'Portaria'
          ? `Histórico · ${formatBlocoLabel(user.bloco)}`
          : 'Minha Lista de Execução';

  const initials = user.nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleNav = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 overflow-y-auto pb-20">
      <div className="flex items-center justify-between h-16 px-5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/aistudio/icon-192_e240df1b.png"
            alt="Logo Manutenção OS"
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-lg object-cover shrink-0"
          />
          <span className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
            Manutenção OS
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fechar menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Conta e ações rápidas no topo para nunca ficarem encobertas */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 px-2 py-1.5">
          <div className="h-9 w-9 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-display text-xs font-bold flex items-center justify-center shrink-0">
            {initials || 'US'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {user.nome}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{roleSubtitle}</p>
          </div>
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenPasswordModal();
            }}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            Senha
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            Sair
          </button>
        </div>
      </div>

      <nav className="p-3 space-y-1" aria-label="Navegação principal">
        <button
          type="button"
          onClick={() => handleNav('orders')}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === 'orders'
              ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <ClipboardList className="h-4 w-4 shrink-0" />
            <span className="truncate">Ordens de Serviço</span>
          </span>
          {openCount > 0 && (
            <span
              className={`font-mono tabular-nums text-xs font-semibold shrink-0 ${
                lateCount > 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {openCount}
            </span>
          )}
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => handleNav('users')}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="h-4 w-4 shrink-0" />
            <span className="truncate">Usuários</span>
          </button>
        )}
      </nav>

      <div className="px-3 pt-3 mt-1 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
        <button
          type="button"
          onClick={onToggleSound}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-2.5">
            {soundMuted ? (
              <VolumeX className="h-4 w-4 shrink-0 text-slate-400" />
            ) : (
              <Volume2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            )}
            <span>Alerta sonoro</span>
          </span>
          <span className="text-[11px] font-semibold">
            {soundMuted ? 'Silenciado' : 'Ativo'}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleDarkMode}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span className="inline-flex items-center gap-2.5">
            {darkMode ? (
              <Sun className="h-4 w-4 shrink-0" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" />
            )}
            <span>Aparência</span>
          </span>
          <span className="text-[11px] font-semibold">{darkMode ? 'Escuro' : 'Claro'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Sidebar desktop */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh no-print">
        {sidebarContent}
      </aside>

      {/* Drawer mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print" role="dialog" aria-modal="true" aria-label="Menu de navegação">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-dvh">{sidebarContent}</div>
        </div>
      )}

      {/* Área principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 sm:gap-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                Manutenção
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-white truncate">
                {breadcrumbCurrent}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Sininho de notificações em vermelho */}
            <div ref={bellWrapRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                aria-label={
                  unreadCount > 0
                    ? `Notificações (${unreadCount} não lidas)`
                    : 'Notificações'
                }
                aria-expanded={bellOpen}
                title="Notificações de Ordens de Serviço"
                className={`relative inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0 ${
                  unreadCount > 0
                    ? 'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/80'
                    : 'border-slate-200 dark:border-slate-700 text-red-600/80 dark:text-red-400/80 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400'
                }`}
              >
                <Bell className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] sm:min-w-[20px] sm:h-5 px-1 rounded-full bg-red-600 text-white font-mono tabular-nums text-[10px] sm:text-[11px] font-bold flex items-center justify-center shadow-xs">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div
                  role="region"
                  aria-label="Central de notificações"
                  className="fixed inset-x-3 top-[3.75rem] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        Notificações
                      </span>
                      {unreadCount > 0 && (
                        <span className="font-mono tabular-nums text-xs font-semibold text-red-600 dark:text-red-400">
                          · {unreadCount} {unreadCount === 1 ? 'nova' : 'novas'}
                        </span>
                      )}
                    </div>
                    {notifications.length > 0 && (
                      <div className="flex items-center gap-1 shrink-0">
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={onMarkAllRead}
                            title="Marcar todas como lidas"
                            className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                          >
                            <CheckCheck className="h-3.5 w-3.5" />
                            Lidas
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onClearNotifications}
                          title="Limpar notificações"
                          aria-label="Limpar notificações"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="px-4 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                      Nenhuma notificação de OS por enquanto.
                    </div>
                  ) : (
                    <ul className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.map((n) => {
                        const icon =
                          n.kind === 'completed' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : n.kind === 'started' ? (
                            <Wrench className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                          ) : (
                            <Clock className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                          );

                        return (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectNotification(n);
                                setBellOpen(false);
                              }}
                              className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
                                !n.read ? 'bg-red-50/45 dark:bg-red-950/20' : ''
                              }`}
                            >
                              {icon}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {n.title}
                                  </span>
                                  <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                                    {n.timestamp}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                                  {n.message}
                                </p>
                                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                                  {n.numeroOS} · {formatBlocoLabel(n.bloco)} · Apto {n.apartamento}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {canCreateOrder && activeTab === 'orders' && (
              <button
                type="button"
                onClick={onOpenNewOrder}
                aria-label="Abrir nova ordem de serviço"
                className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-4 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span className="sm:hidden">Nova</span>
                <span className="hidden sm:inline">Nova Ordem</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sair do sistema"
              aria-label="Sair do sistema"
              className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:h-10 sm:w-auto sm:px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 lg:py-8 pb-[max(5rem,calc(4rem+env(safe-area-inset-bottom)))]">
          {children}
        </main>
      </div>
    </div>
  );
}
