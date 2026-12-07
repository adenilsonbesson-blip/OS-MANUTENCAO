export type UserRole = 'Administrador' | 'Portaria' | 'Responsavel';

export type OrderStatus = 'Em Aberto' | 'Executado';

export type StatusFilter = 'Todos' | 'Em Aberto' | 'Atrasado' | 'Executado';

export const BLOCOS = [
  'GUARAPARI',
  'PARATI',
  'CAMBORIU',
  'ARARUAMA',
  'CENTRAL',
] as const;

export const TIPOS_SERVICO = [
  'Hidráulica',
  'Elétrica',
  'Alvenaria',
  'Outra',
] as const;

export const ESPECIALIDADES = [
  'Encanador',
  'Elétrica',
  'Diversos',
] as const;

export const PERFIS: { value: UserRole; label: string }[] = [
  { value: 'Portaria', label: 'Portaria (Bloco)' },
  { value: 'Responsavel', label: 'Responsável (Manutenção)' },
  { value: 'Administrador', label: 'Administrador' },
];

export interface AuthUser {
  id: number | string;
  usuario: string;
  nome: string;
  perfil: UserRole;
  bloco: string;
  especialidade: string;
}

export interface AdminUserRecord {
  id: number | string;
  usuario: string;
  nome: string;
  perfil: UserRole;
  bloco: string;
  especialidade: string;
  ativo: 'Sim' | 'Não' | string;
}

export interface Responsavel {
  usuario: string;
  nome: string;
  especialidade: string;
}

export interface ServiceOrder {
  numeroOS: string;
  dataAbertura: string;
  bloco: string;
  apartamento: string;
  solicitante: string;
  dataExecucao: string;
  tipoServico: string;
  descricao: string;
  nomeResponsavel: string;
  usuarioResponsavel: string;
  nomePorteiro: string;
  status: OrderStatus | string;
  dataConclusao: string;
}

export interface CreateOrderPayload {
  bloco: string;
  apartamento: string;
  solicitante: string;
  dataHoraExecucao: string;
  tipoServico: string;
  usuarioResponsavel: string;
  nomeResponsavel: string;
  nomePorteiro: string;
  descricao: string;
}

export interface EditOrderPayload extends CreateOrderPayload {
  numeroOS: string;
}

export interface CreateUserPayload {
  nome: string;
  usuario: string;
  senha: string;
  perfil: UserRole;
  bloco: string;
  especialidade: string;
}

export interface EditUserPayload {
  id: number | string;
  nome: string;
  usuario: string;
  perfil: UserRole;
  bloco: string;
  especialidade: string;
  ativo: 'Sim' | 'Não';
}

export interface OrderAlertItem {
  kind: 'new' | 'completed';
  order: ServiceOrder;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}
