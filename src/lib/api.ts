import type {
  AdminUserRecord,
  AuthUser,
  CreateOrderPayload,
  CreateUserPayload,
  EditOrderPayload,
  EditUserPayload,
  Responsavel,
  ServiceOrder,
} from '../types';

const DEFAULT_API_URL =
  'https://script.google.com/macros/s/AKfycbyRR3a10hFi01rpQ5EGLsvfY5vR_-aoLlJq5q2DMepJxiEN2dc11sQy_NQXPj12eOAn/exec';

export const API_URL: string =
  (import.meta.env.VITE_API_URL && String(import.meta.env.VITE_API_URL).trim()) ||
  DEFAULT_API_URL;

interface ApiBaseResponse {
  success: boolean;
  message?: string;
}

async function callApi<T extends ApiBaseResponse>(
  action: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  if (!API_URL || API_URL.includes('YOUR_DEPLOYMENT_ID')) {
    throw new Error('Configure a variável VITE_API_URL com a URL do Google Apps Script.');
  }

  // Sem header Content-Type: application/json para evitar preflight OPTIONS no Apps Script
  const response = await fetch(API_URL, {
    method: 'POST',
    body: JSON.stringify({ action, ...data }),
  });

  if (!response.ok) {
    throw new Error('Erro de comunicação com o servidor. Tente novamente.');
  }

  return (await response.json()) as T;
}

export const maintenanceApi = {
  loginUser(usuario: string, senha: string) {
    return callApi<ApiBaseResponse & { user?: AuthUser }>('loginUser', { usuario, senha });
  },

  changeMyPassword(currentPass: string, newPass: string, currentUser: AuthUser) {
    return callApi<ApiBaseResponse>('changeMyPassword', {
      currentPass,
      newPass,
      currentUser,
    });
  },

  resetUserPassword(userId: number | string, newPass: string, adminUser: AuthUser) {
    return callApi<ApiBaseResponse>('resetUserPassword', {
      userId,
      newPass,
      adminUser,
    });
  },

  getUsers(adminUser: AuthUser) {
    return callApi<ApiBaseResponse & { users?: AdminUserRecord[] }>('getUsers', {
      adminUser,
    });
  },

  async saveUser(payload: CreateUserPayload, adminUser: AuthUser) {
    const res = await callApi<ApiBaseResponse>('saveUser', { payload, adminUser });
    // Compatibilidade com Code.gs onde BLOCOS_VALIDOS possui 'Guarapari' em vez de 'GUARAPARI'
    if (
      !res.success &&
      res.message === 'Bloco inválido.' &&
      payload.bloco.toUpperCase() === 'GUARAPARI'
    ) {
      const altBloco = payload.bloco === 'GUARAPARI' ? 'Guarapari' : 'GUARAPARI';
      return callApi<ApiBaseResponse>('saveUser', {
        payload: { ...payload, bloco: altBloco },
        adminUser,
      });
    }
    return res;
  },

  async editUser(payload: EditUserPayload, adminUser: AuthUser) {
    let res = await callApi<ApiBaseResponse>('editUser', { payload, adminUser });
    if (
      !res.success &&
      res.message === 'Bloco inválido.' &&
      payload.bloco.toUpperCase() === 'GUARAPARI'
    ) {
      const altBloco = payload.bloco === 'GUARAPARI' ? 'Guarapari' : 'GUARAPARI';
      res = await callApi<ApiBaseResponse>('editUser', {
        payload: { ...payload, bloco: altBloco },
        adminUser,
      });
    }
    if (!res.success && res.message === 'Ação inválida.') {
      return {
        success: false,
        message:
          'Atualize e republique o arquivo google-apps-script/Code.gs no Google Apps Script para habilitar a edição de usuários.',
      };
    }
    return res;
  },

  async deleteUser(userId: number | string, adminUser: AuthUser) {
    const res = await callApi<ApiBaseResponse>('deleteUser', { userId, adminUser });
    if (!res.success && res.message === 'Ação inválida.') {
      return {
        success: false,
        message:
          'Atualize e republique o arquivo google-apps-script/Code.gs no Google Apps Script para habilitar a exclusão de usuários.',
      };
    }
    return res;
  },

  toggleUserStatus(userId: number | string, adminUser: AuthUser) {
    return callApi<ApiBaseResponse>('toggleUserStatus', { userId, adminUser });
  },

  getResponsaveis() {
    return callApi<ApiBaseResponse & { list?: Responsavel[] }>('getResponsaveis');
  },

  createOrder(orderData: CreateOrderPayload, currentUser: AuthUser) {
    return callApi<ApiBaseResponse & { numeroOS?: string }>('createOrder', {
      orderData,
      currentUser,
    });
  },

  getOrders(currentUser: AuthUser, filtroBloco: string | null) {
    return callApi<ApiBaseResponse & { orders?: ServiceOrder[] }>('getOrders', {
      currentUser,
      filtroBloco,
    });
  },

  async startOrder(numeroOS: string, currentUser: AuthUser) {
    const res = await callApi<ApiBaseResponse & { alreadyStarted?: boolean }>('startOrder', {
      numeroOS,
      currentUser,
    });
    if (!res.success && res.message === 'Ação inválida.') {
      return {
        success: false,
        message:
          'Atualize e republique o arquivo google-apps-script/Code.gs no Google Apps Script para ativar o status "Executando Serviço".',
      };
    }
    return res;
  },

  completeOrder(numeroOS: string, currentUser: AuthUser) {
    return callApi<ApiBaseResponse & { dataConclusao?: string }>('completeOrder', {
      numeroOS,
      currentUser,
    });
  },

  editOrder(orderData: EditOrderPayload, currentUser: AuthUser) {
    return callApi<ApiBaseResponse>('editOrder', { orderData, currentUser });
  },

  deleteOrder(numeroOS: string, currentUser: AuthUser) {
    return callApi<ApiBaseResponse>('deleteOrder', { numeroOS, currentUser });
  },
};
