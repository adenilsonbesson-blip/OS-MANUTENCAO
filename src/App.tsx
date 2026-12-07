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
import { formatBlocoLabel, isOrderExecuting, isOrderLate } from './lib/dateUtils';
import type {
  AdminUserRecord,
  AppNotification,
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

const SESSION_KEY = 'manutencao_os_session';
const THEME_KEY = 'manutencao_os_theme';
const MUTE_KEY = 'manutencao_os_muted';
const NOTIFS_PREFIX = 'manutencao_os_notifs_';
const POLL_INTERVAL_MS = 5000;
const SESSION_LOGOUT_HOUR = 18;
const MAX_NOTIFICATIONS = 40;

interface StoredSession {
  user: AuthUser;
  expiresAt: number;
}

function computeNext18hTimestamp(now = new Date()): number {
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    SESSION_LOGOUT_HOUR,
    0,
    0,
    0,
  );
  // Se o login ocorrer a partir das 18:00, expira às 18:00 do dia seguinte
  if (now.getTime() >= target.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

function saveSession(user: AuthUser, existingExpiresAt?: number): StoredSession {
  const session: StoredSession = {
    user,
    expiresAt: existingExpiresAt ?? computeNext18hTimestamp(),
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore storage errors
  }
  return session;
}

function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem('manutencao_os_user');
  } catch {
    // ignore
  }
}

function readInitialSession(): { session: StoredSession | null; expired: boolean } {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return { session: null, expired: false };
    const parsed = JSON.parse(raw) as StoredSession;
    if (!parsed?.user || typeof parsed.expiresAt !== 'number') {
      clearSession();
      return { session: null, expired: false };
    }
    if (Date.now() >= parsed.expiresAt) {
      clearSession();
      return { session: null, expired: true };
    }
    return { session: parsed, expired: false };
  } catch {
    clearSession();
    return { session: null, expired: false };
  }
}

function readUserNotifications(userId: number | string): AppNotification[] {
  try {
    const raw = localStorage.getItem(`${NOTIFS_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AppNotification[]).slice(0, MAX_NOTIFICATIONS) : [];
  } catch {
    return [];
  }
}

function saveUserNotifications(userId: number | string, items: AppNotification[]): void {
  try {
    localStorage.setItem(
      `${NOTIFS_PREFIX}${userId}`,
      JSON.stringify(items.slice(0, MAX_NOTIFICATIONS)),
    );
  } catch {
    // ignore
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

function formatShortTimeNow(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export default function App() {
  const initial = useMemo(() => readInitialSession(), []);
  const [session, setSession] = useState<StoredSession | null>(initial.session);
  const user = session?.user ?? null;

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

  // Notificações do sininho
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    initial.session ? readUserNotifications(initial.session.user.id) : [],
  );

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

  // Refs para detecção de novas ordens / execuções / baixas sem re-renderizar timers
  const knownOpenIdsRef = useRef<Set<string>>(new Set());
  const knownStatusesRef = useRef<Record<string, string>>({});
  const initializedRef = useRef(false);
  const startingSetRef = useRef<Set<string>>(new Set());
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

  const appendNotifications = useCallback(
    (userId: number | string, incoming: Omit<AppNotification, 'id' | 'timestamp' | 'read'>[]) => {
      if (incoming.length === 0) return;
      const stamp = formatShortTimeNow();
      setNotifications((prev) => {
        const nextItems: AppNotification[] = incoming.map((item) => ({
          ...item,
          id: `${Date.now()}-${item.kind}-${item.numeroOS}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: stamp,
          read: false,
        }));
        const merged = [...nextItems, ...prev].slice(0, MAX_NOTIFICATIONS);
        saveUserNotifications(userId, merged);
        return merged;
      });
    },
    [],
  );

  // Avisa caso a sessão anterior tenha expirado às 18:00
  useEffect(() => {
    if (initial.expired) {
      pushToast('Sessão encerrada automaticamente após as 18:00.', 'info');
    }
  }, [initial.expired, pushToast]);

  // Logout (manual ou automático às 18:00)
  const performLogout = useCallback(
    (reason?: string) => {
      stopAlarm();
      clearSession();
      setSession(null);
      setOrders([]);
      setUsers([]);
      setResponsaveis([]);
      setNotifications([]);
      setAlertQueue([]);
      setDetailOrder(null);
      setEditUserTarget(null);
      setDeleteUserTarget(null);
      knownOpenIdsRef.current.clear();
      knownStatusesRef.current = {};
      initializedRef.current = false;
      startingSetRef.current.clear();
      if (reason) pushToast(reason, 'info');
    },
    [pushToast],
  );

  // Monitora expiração automática às 18:00
  useEffect(() => {
    if (!session) return;
    const checkExpiry = () => {
      if (Date.now() >= session.expiresAt) {
        performLogout('Sessão encerrada automaticamente às 18:00.');
      }
    };

    const msLeft = Math.max(0, session.expiresAt - Date.now());
    const exactTimer = setTimeout(checkExpiry, msLeft + 500);
    const interval = setInterval(checkExpiry, 30000);
    const onVisible = () => {
      if (!document.hidden) checkExpiry();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearTimeout(exactTimer);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [session, performLogout]);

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
          const incomingNotifs: Omit<AppNotification, 'id' | 'timestamp' | 'read'>[] = [];

          if (user.perfil === 'Responsavel') {
            const novas = list.filter(
              (o) => o.status === 'Em Aberto' && !knownOpenIdsRef.current.has(o.numeroOS),
            );
            for (const o of novas) {
              knownOpenIdsRef.current.add(o.numeroOS);
              incomingAlerts.push({ kind: 'new', order: o });
              incomingNotifs.push({
                kind: 'new',
                numeroOS: o.numeroOS,
                bloco: o.bloco,
                apartamento: o.apartamento,
                title: 'Nova OS recebida',
                message: `${o.tipoServico} — ${o.solicitante} (${formatBlocoLabel(o.bloco)})`,
              });
            }
          }

          for (const o of list) {
            const prev = knownStatusesRef.current[o.numeroOS];
            const curr = String(o.status || '').trim();

            if (!prev && user.perfil !== 'Responsavel') {
              incomingNotifs.push({
                kind: 'new',
                numeroOS: o.numeroOS,
                bloco: o.bloco,
                apartamento: o.apartamento,
                title: 'Nova OS gerada',
                message: `${o.tipoServico} atribuída a ${o.nomeResponsavel}`,
              });
              pushToast(`Nova ordem registrada: ${o.numeroOS} (${formatBlocoLabel(o.bloco)})`, 'info');
            } else if (prev === 'Em Aberto' && curr === 'Executando Serviço') {
              incomingNotifs.push({
                kind: 'started',
                numeroOS: o.numeroOS,
                bloco: o.bloco,
                apartamento: o.apartamento,
                title: 'Executando Serviço',
                message: `${o.nomeResponsavel} abriu a OS e iniciou a execução.`,
              });
              if (user.perfil === 'Portaria' || user.perfil === 'Administrador') {
                incomingAlerts.push({ kind: 'started', order: o });
              }
              pushToast(
                `${o.nomeResponsavel} está executando o serviço da ${o.numeroOS}!`,
                'info',
              );
            } else if (
              (prev === 'Em Aberto' || prev === 'Executando Serviço') &&
              curr === 'Executado'
            ) {
              incomingNotifs.push({
                kind: 'completed',
                numeroOS: o.numeroOS,
                bloco: o.bloco,
                apartamento: o.apartamento,
                title: 'Serviço concluído',
                message: `Baixa registrada por ${o.nomeResponsavel}.`,
              });
              if (user.perfil === 'Portaria' || user.perfil === 'Administrador') {
                incomingAlerts.push({ kind: 'completed', order: o });
              }
              pushToast(
                `${o.numeroOS} foi concluída por ${o.nomeResponsavel}!`,
                'success',
              );
            }

            knownStatusesRef.current[o.numeroOS] = curr;
          }

          if (incomingNotifs.length > 0) {
            appendNotifications(user.id, incomingNotifs);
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
        setDetailOrder((prevDetail) => {
          if (!prevDetail) return null;
          const updated = list.find((x) => x.numeroOS === prevDetail.numeroOS);
          return updated ?? prevDetail;
        });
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
    [user, blocoFilter, pushToast, appendNotifications],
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
      const saved = saveSession(res.user);
      setSession(saved);
      setNotifications(readUserNotifications(res.user.id));
      setActiveTab('orders');
      setBlocoFilter('Todos');
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Erro ao conectar com o servidor.';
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
        appendNotifications(user.id, [
          {
            kind: 'new',
            numeroOS: res.numeroOS,
            bloco: payload.bloco,
            apartamento: payload.apartamento,
            title: 'OS gerada',
            message: `${payload.tipoServico} enviada para ${payload.nomeResponsavel}`,
          },
        ]);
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

  const handleStartOrder = useCallback(
    async (order: ServiceOrder) => {
      if (!user) return;
      if (order.status === 'Executado' || isOrderExecuting(order)) return;
      if (startingSetRef.current.has(order.numeroOS)) return;

      startingSetRef.current.add(order.numeroOS);
      const prevStatus = order.status;
      knownStatusesRef.current[order.numeroOS] = 'Executando Serviço';

      // Atualização otimista imediata na lista e no modal aberto
      setOrders((prev) =>
        prev.map((o) =>
          o.numeroOS === order.numeroOS ? { ...o, status: 'Executando Serviço' } : o,
        ),
      );
      setDetailOrder((prev) =>
        prev && prev.numeroOS === order.numeroOS
          ? { ...prev, status: 'Executando Serviço' }
          : prev,
      );

      try {
        const res = await maintenanceApi.startOrder(order.numeroOS, user);
        if (res.success) {
          if (!res.alreadyStarted) {
            pushToast(
              `${order.numeroOS} marcada como "Executando Serviço". Bloco e administração notificados.`,
              'info',
            );
          }
          await loadOrders({ silent: true });
        } else {
          // Reverte se a API rejeitou
          knownStatusesRef.current[order.numeroOS] = prevStatus;
          setOrders((prev) =>
            prev.map((o) => (o.numeroOS === order.numeroOS ? { ...o, status: prevStatus } : o)),
          );
          setDetailOrder((prev) =>
            prev && prev.numeroOS === order.numeroOS ? { ...prev, status: prevStatus } : prev,
          );
          pushToast(res.message || 'Não foi possível iniciar o serviço.', 'error');
        }
      } catch (err) {
        knownStatusesRef.current[order.numeroOS] = prevStatus;
        setOrders((prev) =>
          prev.map((o) => (o.numeroOS === order.numeroOS ? { ...o, status: prevStatus } : o)),
        );
        setDetailOrder((prev) =>
          prev && prev.numeroOS === order.numeroOS ? { ...prev, status: prevStatus } : prev,
        );
        pushToast(err instanceof Error ? err.message : 'Erro ao iniciar serviço.', 'error');
      } finally {
        startingSetRef.current.delete(order.numeroOS);
      }
    },
    [user, pushToast, loadOrders],
  );

  // Quando o Responsável (ex.: encanador) abre uma OS Em Aberto, inicia automaticamente para "Executando Serviço"
  const handleViewOrder = useCallback(
    (order: ServiceOrder) => {
      setDetailOrder(order);
      if (user?.perfil === 'Responsavel' && order.status === 'Em Aberto') {
        void handleStartOrder(order);
      }
    },
    [user, handleStartOrder],
  );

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

  // Handlers de notificações do sininho
  function handleSelectNotification(notif: AppNotification) {
    if (!user) return;
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n));
      saveUserNotifications(user.id, updated);
      return updated;
    });
    const found = orders.find((o) => o.numeroOS === notif.numeroOS);
    if (found) {
      setActiveTab('orders');
      handleViewOrder(found);
    } else {
      pushToast(`A ordem ${notif.numeroOS} não está mais na lista atual.`, 'info');
    }
  }

  function handleMarkAllRead() {
    if (!user) return;
    setNotifications((prev) => {
      const updated = prev.map((n) => ({ ...n, read: true }));
      saveUserNotifications(user.id, updated);
      return updated;
    });
  }

  function handleClearNotifications() {
    if (!user) return;
    setNotifications([]);
    saveUserNotifications(user.id, []);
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
    if (!user || !session) return { success: false, message: 'Sessão inválida.' };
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
        setSession(saveSession(updatedSelf, session.expiresAt));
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
        onLogout={() => performLogout()}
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
        notifications={notifications}
        onSelectNotification={handleSelectNotification}
        onMarkAllRead={handleMarkAllRead}
        onClearNotifications={handleClearNotifications}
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
            onViewOrder={handleViewOrder}
            onEditOrder={(order) => setFormModal({ open: true, mode: 'edit', order })}
            onDeleteOrder={setConfirmDelete}
            onStartOrder={handleStartOrder}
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
        onStart={handleStartOrder}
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
        onStartFromAlert={
          user.perfil === 'Responsavel'
            ? (order) => {
                stopAlarm();
                setAlertQueue((prev) => prev.slice(1));
                setDetailOrder(order);
                void handleStartOrder(order);
              }
            : undefined
        }
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
