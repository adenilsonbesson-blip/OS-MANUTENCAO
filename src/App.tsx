/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChangePasswordModal,
  ConfirmModal,
  EditUserModal,
  OrderAlertModal,
  ResetPasswordModal,
  ToastContainer,
} from './components/ActionModals';
import { LoginView } from './components/LoginView';
import { OrderDetailModal } from './components/OrderDetailModal';
import { OrderFormModal } from './components/OrderFormModal';
import { OrdersView } from './components/OrdersView';
import { type ActiveTab, SidebarLayout } from './components/SidebarLayout';
import { UsersView } from './components/UsersView';
import { maintenanceApi } from './lib/api';
import { playAlarm5Seconds, playSingleLoudBeep, stopAlarm, unlockAudio } from './lib/audio';
import { isOrderLate } from './lib/dateUtils';
import type {
  AdminUserRecord,
  AuthUser,
  CreateOrderPayload,
  CreateUserPayload,
  EditOrderPayload,
  EditUserPayload,
  OrderAlertItem,
  Responsavel,
  ServiceOrder,
  ToastMessage,
} from './types';

const SESSION_KEY = 'manutencao_os_user';
const THEME_KEY = 'manutencao_os_theme';
const MUTE_KEY = 'manutencao_os_muted';
const POLL_INTERVAL_MS = 5000;

function readInitialUser(): AuthUser | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function readInitialDarkMode(): boolean {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

function readInitialMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

function formatClockNow(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(readInitialUser);
  const [darkMode, setDarkMode] = useState<boolean>(readInitialDarkMode);
  const [soundMuted, setSoundMuted] = useState<boolean>(readInitialMuted);
  const [activeTab, setActiveTab] = useState<ActiveTab>('orders');

  // Dados de ordens
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersRefreshing, setOrdersRefreshing] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');
  const [blocoFilter, setBlocoFilter] = useState('Todos');

  // Dados de usuários e responsáveis
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);

  // Modais
  const [formModal, setFormModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    order: ServiceOrder | null;
  }>({ open: false, mode: 'create', order: null });
  const [detailOrder, setDetailOrder] = useState<ServiceOrder | null>(null);
  const [confirmComplete, setConfirmComplete] = useState<ServiceOrder | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ServiceOrder | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUserRecord | null>(null);
  const [editUserTarget, setEditUserTarget] = useState<AdminUserRecord | null>(null);
  const [deleteUserTarget, setDeleteUserTarget] = useState<AdminUserRecord | null>(null);
  const [alertQueue, setAlertQueue] = useState<OrderAlertItem[]>([]);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Refs para detecção de novas ordens / baixas sem re-renderizar timers
  const knownOpenIdsRef = useRef<Set<string>>(new Set());
  const knownStatusesRef = useRef<Record<string, string>>({});
  const initializedRef = useRef(false);
  const soundMutedRef = useRef(soundMuted);
  soundMutedRef.current = soundMuted;

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sincroniza classe .dark no <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Persiste preferência de som
  useEffect(() => {
    try {
      localStorage.setItem(MUTE_KEY, String(soundMuted));
    } catch {
      // ignore
    }
  }, [soundMuted]);

  // Desbloqueio de Web Audio API na primeira interação + Service Worker PWA
  useEffect(() => {
    document.addEventListener('click', unlockAudio, { passive: true });
    document.addEventListener('touchstart', unlockAudio, { passive: true });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    return () => {
      document.removeEventListener('click', unlockAudio);
      document.removeEventListener('touchstart', unlockAudio);
      stopAlarm();
    };
  }, []);

  const loadResponsaveis = useCallback(async () => {
    try {
      const res = await maintenanceApi.getResponsaveis();
      if (res.success && Array.isArray(res.list)) {
        setResponsaveis(res.list);
      }
    } catch {
      // falha silenciosa; select exibirá estado vazio
    }
  }, []);

  const loadUsers = useCallback(async () => {
    if (!user || user.perfil !== 'Administrador') return;
    setUsersLoading(true);
    try {
      const res = await maintenanceApi.getUsers(user);
      if (res.success && Array.isArray(res.users)) {
        setUsers(res.users);
      }
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Erro ao carregar usuários.',
        'error',
      );
    } finally {
      setUsersLoading(false);
    }
  }, [user, pushToast]);

  const loadOrders = useCallback(
    async (opts: { isInitial?: boolean; silent?: boolean; blocoOverride?: string } = {}) => {
      if (!user) return;
      const { isInitial = false, silent = false, blocoOverride } = opts;
      const filtroBloco =
        user.perfil === 'Administrador' ? (blocoOverride ?? blocoFilter) : null;

      if (isInitial) setOrdersLoading(true);
      else if (!silent) setOrdersRefreshing(true);

      try {
        const res = await maintenanceApi.getOrders(user, filtroBloco);
        const list = res.orders || [];

        if (isInitial || !initializedRef.current) {
          knownOpenIdsRef.current.clear();
          knownStatusesRef.current = {};
          for (const o of list) {
            knownStatusesRef.current[o.numeroOS] = o.status;
            if (o.status === 'Em Aberto') knownOpenIdsRef.current.add(o.numeroOS);
          }
          initializedRef.current = true;
        } else {
          const incomingAlerts: OrderAlertItem[] = [];

          if (user.perfil === 'Responsavel') {
            const novas = list.filter(
              (o) => o.status === 'Em Aberto' && !knownOpenIdsRef.current.has(o.numeroOS),
            );
            for (const o of novas) {
              knownOpenIdsRef.current.add(o.numeroOS);
              incomingAlerts.push({ kind: 'new', order: o });
            }
          }

          for (const o of list) {
            const prev = knownStatusesRef.current[o.numeroOS];
            if (!prev && user.perfil !== 'Responsavel') {
              pushToast(`Nova ordem registrada: ${o.numeroOS} (${o.bloco})`, 'info');
            } else if (prev === 'Em Aberto' && o.status === 'Executado') {
              if (user.perfil === 'Portaria' || user.perfil === 'Administrador') {
                incomingAlerts.push({ kind: 'completed', order: o });
              }
              pushToast(
                `${o.numeroOS} foi concluída por ${o.nomeResponsavel}!`,
                'success',
              );
            }
            knownStatusesRef.current[o.numeroOS] = o.status;
          }

          if (incomingAlerts.length > 0) {
            playAlarm5Seconds(soundMutedRef.current);
            setAlertQueue((prevQueue) => {
              const existingKeys = new Set(
                prevQueue.map((item) => `${item.kind}:${item.order.numeroOS}`),
              );
              const uniqueNew = incomingAlerts.filter(
                (item) => !existingKeys.has(`${item.kind}:${item.order.numeroOS}`),
              );
              return [...prevQueue, ...uniqueNew];
            });
          }
        }

        setOrders(list);
        setOrdersError('');
        setLastUpdated(formatClockNow());
      } catch (err) {
        if (!silent) {
          setOrdersError(
            err instanceof Error ? err.message : 'Erro ao carregar ordens de serviço.',
          );
        }
      } finally {
        setOrdersLoading(false);
        setOrdersRefreshing(false);
      }
    },
    [user, blocoFilter, pushToast],
  );

  // Inicialização ao entrar e polling de 5 segundos
  useEffect(() => {
    if (!user) return;
    initializedRef.current = false;
    loadOrders({ isInitial: true });

    if (user.perfil === 'Administrador' || user.perfil === 'Portaria') {
      loadResponsaveis();
    }

    const timer = setInterval(() => {
      loadOrders({ silent: true });
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (!document.hidden) {
        loadOrders({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, loadOrders, loadResponsaveis]);

  // Carrega lista de usuários ao abrir a aba Usuários
  useEffect(() => {
    if (user?.perfil === 'Administrador' && activeTab === 'users') {
      loadUsers();
    }
  }, [user, activeTab, loadUsers]);

  // Handlers de autenticação
  async function handleLogin(usuario: string, senha: string): Promise<string | null> {
    try {
      const res = await maintenanceApi.loginUser(usuario, senha);
      if (!res.success || !res.user) {
        return res.message || 'Usuário ou senha inválidos.';
      }
      setUser(res.user);
      setActiveTab('orders');
      setBlocoFilter('Todos');
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(res.user));
      } catch {
        // ignore
      }
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Erro ao conectar com o servidor.';
    }
  }

  function handleLogout() {
    stopAlarm();
    setUser(null);
    setOrders([]);
    setUsers([]);
    setResponsaveis([]);
    setAlertQueue([]);
    setDetailOrder(null);
    setEditUserTarget(null);
    setDeleteUserTarget(null);
    knownOpenIdsRef.current.clear();
    knownStatusesRef.current = {};
    initializedRef.current = false;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }

  // Handlers de ordens
  async function handleCreateOrder(payload: CreateOrderPayload) {
    if (!user) return { success: false, message: 'Sessão inválida.' };
    const res = await maintenanceApi.createOrder(payload, user);
    if (res.success) {
      pushToast(res.message || 'Ordem registrada com sucesso!', 'success');
      if (res.numeroOS) {
        knownStatusesRef.current[res.numeroOS] = 'Em Aberto';
      }
      await loadOrders({ silent: true });
    }
    return res;
  }

  async function handleEditOrder(payload: EditOrderPayload) {
    if (!user) return { success: false, message: 'Sessão inválida.' };
    const res = await maintenanceApi.editOrder(payload, user);
    if (res.success) {
      pushToast(res.message || 'Ordem atualizada com sucesso!', 'success');
      await loadOrders({ silent: true });
    }
    return res;
  }

  async function handleConfirmComplete() {
    if (!user || !confirmComplete) return;
    setActionBusy(true);
    try {
      const res = await maintenanceApi.completeOrder(confirmComplete.numeroOS, user);
      if (res.success) {
        knownStatusesRef.current[confirmComplete.numeroOS] = 'Executado';
        pushToast(`Ordem ${confirmComplete.numeroOS} concluída com sucesso!`, 'success');
        setConfirmComplete(null);
        await loadOrders({ silent: true });
      } else {
        pushToast(res.message || 'Não foi possível concluir a ordem.', 'error');
        setConfirmComplete(null);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao dar baixa.', 'error');
      setConfirmComplete(null);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!user || !confirmDelete) return;
    setActionBusy(true);
    try {
      const res = await maintenanceApi.deleteOrder(confirmDelete.numeroOS, user);
      if (res.success) {
        delete knownStatusesRef.current[confirmDelete.numeroOS];
        knownOpenIdsRef.current.delete(confirmDelete.numeroOS);
        pushToast(res.message || `Ordem ${confirmDelete.numeroOS} excluída.`, 'success');
        setConfirmDelete(null);
        await loadOrders({ silent: true });
      } else {
        pushToast(res.message || 'Não foi possível excluir a ordem.', 'error');
        setConfirmDelete(null);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao excluir ordem.', 'error');
      setConfirmDelete(null);
    } finally {
      setActionBusy(false);
    }
  }

  // Handlers de usuários (Admin)
  async function handleCreateUser(payload: CreateUserPayload) {
    if (!user) return { success: false, message: 'Sessão inválida.' };
    const res = await maintenanceApi.saveUser(payload, user);
    if (res.success) {
      pushToast(res.message || 'Usuário cadastrado!', 'success');
      await Promise.all([loadUsers(), loadResponsaveis()]);
    }
    return res;
  }

  async function handleEditUser(payload: EditUserPayload) {
    if (!user) return { success: false, message: 'Sessão inválida.' };
    const res = await maintenanceApi.editUser(payload, user);
    if (res.success) {
      pushToast(res.message || 'Usuário atualizado com sucesso!', 'success');
      if (Number(payload.id) === Number(user.id)) {
        const updatedSelf: AuthUser = {
          ...user,
          nome: payload.nome,
          usuario: payload.usuario,
          bloco:
            payload.perfil === 'Portaria'
              ? payload.bloco
              : payload.perfil === 'Administrador'
                ? 'Todos'
                : 'N/A',
          especialidade: payload.perfil === 'Responsavel' ? payload.especialidade : 'N/A',
        };
        setUser(updatedSelf);
        try {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(updatedSelf));
        } catch {
          // ignore
        }
      }
      await Promise.all([loadUsers(), loadResponsaveis()]);
    }
    return res;
  }

  async function handleConfirmDeleteUser() {
    if (!user || !deleteUserTarget) return;
    setActionBusy(true);
    try {
      const res = await maintenanceApi.deleteUser(deleteUserTarget.id, user);
      if (res.success) {
        pushToast(res.message || `Usuário ${deleteUserTarget.usuario} excluído.`, 'success');
        setDeleteUserTarget(null);
        await Promise.all([loadUsers(), loadResponsaveis()]);
      } else {
        pushToast(res.message || 'Não foi possível excluir o usuário.', 'error');
        setDeleteUserTarget(null);
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao excluir usuário.', 'error');
      setDeleteUserTarget(null);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleToggleUserStatus(target: AdminUserRecord) {
    if (!user) return;
    try {
      const res = await maintenanceApi.toggleUserStatus(target.id, user);
      if (res.success) {
        const nextLabel = target.ativo === 'Sim' ? 'desativado' : 'ativado';
        pushToast(`Usuário ${target.usuario} ${nextLabel}.`, 'info');
        await Promise.all([loadUsers(), loadResponsaveis()]);
      } else {
        pushToast(res.message || 'Erro ao alterar status.', 'error');
      }
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erro ao alterar status.', 'error');
    }
  }

  const { openCount, lateCount } = useMemo(() => {
    let open = 0;
    let late = 0;
    for (const o of orders) {
      if (o.status !== 'Executado') {
        open += 1;
        if (isOrderLate(o)) late += 1;
      }
    }
    return { openCount: open, lateCount: late };
  }, [orders]);

  if (!user) {
    return (
      <>
        <LoginView
          onLogin={handleLogin}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((d) => !d)}
        />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      <SidebarLayout
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenNewOrder={() => setFormModal({ open: true, mode: 'create', order: null })}
        onOpenPasswordModal={() => setPassModalOpen(true)}
        onLogout={handleLogout}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        soundMuted={soundMuted}
        onToggleSound={() => {
          unlockAudio();
          setSoundMuted((m) => {
            const next = !m;
            if (next) {
              stopAlarm();
            } else {
              playSingleLoudBeep();
            }
            return next;
          });
        }}
        openCount={openCount}
        lateCount={lateCount}
      >
        {activeTab === 'orders' ? (
          <OrdersView
            user={user}
            orders={orders}
            loading={ordersLoading}
            refreshing={ordersRefreshing}
            error={ordersError}
            lastUpdated={lastUpdated}
            blocoFilter={blocoFilter}
            onBlocoFilterChange={(nextBloco) => {
              setBlocoFilter(nextBloco);
              initializedRef.current = false;
              loadOrders({ blocoOverride: nextBloco });
            }}
            onRefresh={() => loadOrders()}
            onOpenNewOrder={() => setFormModal({ open: true, mode: 'create', order: null })}
            onViewOrder={setDetailOrder}
            onEditOrder={(order) => setFormModal({ open: true, mode: 'edit', order })}
            onDeleteOrder={setConfirmDelete}
            onCompleteOrder={setConfirmComplete}
          />
        ) : (
          <UsersView
            currentUserId={user.id}
            users={users}
            loading={usersLoading}
            onRefresh={loadUsers}
            onCreateUser={handleCreateUser}
            onToggleStatus={handleToggleUserStatus}
            onOpenEditUser={setEditUserTarget}
            onOpenDeleteUser={setDeleteUserTarget}
            onOpenResetPassword={setResetTarget}
          />
        )}
      </SidebarLayout>

      {/* Modais */}
      <OrderFormModal
        open={formModal.open}
        mode={formModal.mode}
        initialOrder={formModal.order}
        user={user}
        responsaveis={responsaveis}
        onClose={() => setFormModal({ open: false, mode: 'create', order: null })}
        onCreate={handleCreateOrder}
        onEdit={handleEditOrder}
      />

      <OrderDetailModal
        order={detailOrder}
        user={user}
        onClose={() => setDetailOrder(null)}
        onEdit={(order) => setFormModal({ open: true, mode: 'edit', order })}
        onDelete={setConfirmDelete}
        onComplete={setConfirmComplete}
      />

      <ConfirmModal
        open={Boolean(confirmComplete)}
        title="Confirmar conclusão"
        description={
          confirmComplete
            ? `Deseja registrar a baixa da ordem ${confirmComplete.numeroOS} (${confirmComplete.bloco} — Apto ${confirmComplete.apartamento})? A data e hora de conclusão serão gravadas na planilha.`
            : ''
        }
        confirmLabel="Confirmar baixa"
        tone="success"
        loading={actionBusy}
        onCancel={() => setConfirmComplete(null)}
        onConfirm={handleConfirmComplete}
      />

      <ConfirmModal
        open={Boolean(confirmDelete)}
        title="Excluir ordem de serviço"
        description={
          confirmDelete
            ? `Tem certeza que deseja excluir a ordem ${confirmDelete.numeroOS}? Esta ação removerá o registro definitivamente da planilha.`
            : ''
        }
        confirmLabel="Excluir definitivamente"
        tone="danger"
        loading={actionBusy}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <ChangePasswordModal
        open={passModalOpen}
        onClose={() => setPassModalOpen(false)}
        onSubmit={(curr, next) => maintenanceApi.changeMyPassword(curr, next, user)}
      />

      <ResetPasswordModal
        targetUser={resetTarget}
        onClose={() => setResetTarget(null)}
        onSubmit={async (userId, newPass) => {
          const res = await maintenanceApi.resetUserPassword(userId, newPass, user);
          if (res.success) {
            pushToast(res.message || 'Senha redefinida com sucesso!', 'success');
          }
          return res;
        }}
      />

      <EditUserModal
        targetUser={editUserTarget}
        isSelf={Boolean(editUserTarget && Number(editUserTarget.id) === Number(user.id))}
        onClose={() => setEditUserTarget(null)}
        onSubmit={handleEditUser}
      />

      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        title="Excluir usuário"
        description={
          deleteUserTarget
            ? `Tem certeza que deseja excluir o usuário "${deleteUserTarget.nome}" (${deleteUserTarget.usuario})? Esta ação removerá a conta definitivamente da planilha.`
            : ''
        }
        confirmLabel="Excluir usuário"
        tone="danger"
        loading={actionBusy}
        onCancel={() => setDeleteUserTarget(null)}
        onConfirm={handleConfirmDeleteUser}
      />

      <OrderAlertModal
        item={alertQueue[0] ?? null}
        remainingCount={alertQueue.length}
        onAcknowledge={() => {
          stopAlarm();
          setAlertQueue((prev) => prev.slice(1));
        }}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
