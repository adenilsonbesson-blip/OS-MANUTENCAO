import { type FormEvent, useState } from 'react';
import { Eye, EyeOff, Loader2, Moon, Sun, ArrowRight } from 'lucide-react';
import { unlockAudio } from '../lib/audio';

interface LoginViewProps {
  onLogin: (usuario: string, senha: string) => Promise<string | null>;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function LoginView({ onLogin, darkMode, onToggleDarkMode }: LoginViewProps) {
  const [usuario, setUsuario] = useState('');
  const [senha, setSenha] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    unlockAudio();
    if (!usuario.trim() || !senha.trim()) {
      setError('Informe usuário e senha para continuar.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const errMsg = await onLogin(usuario.trim(), senha);
      if (errMsg) setError(errMsg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Painel editorial / arquitetônico à esquerda (desktop) */}
      <aside className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 xl:p-16 bg-slate-900 text-white relative overflow-hidden">
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
        >
          <defs>
            <pattern id="arch-grid" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M 48 0 L 0 0 0 48" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#arch-grid)" />
        </svg>

        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/assets/aistudio/icon-192_e240df1b.png"
            alt="Ícone Manutenção OS"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-lg object-cover"
          />
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            Manutenção Condomínio
          </span>
        </div>

        <div className="relative z-10 max-w-xl">
          <p className="text-sm font-medium text-blue-300 mb-4">
            Gestão operacional de ordens de serviço
          </p>
          <h1
            className="font-display text-4xl xl:text-5xl font-bold tracking-tight leading-[1.12] text-white"
            style={{ textWrap: 'balance' }}
          >
            Portarias, manutenção e administração em sincronia.
          </h1>
          <p className="mt-6 text-base leading-relaxed text-slate-300 max-w-lg">
            Abra chamados por bloco, acompanhe prazos de execução com alertas sonoros em tempo real
            e mantenha todo o histórico integrado à planilha do condomínio.
          </p>

          <div className="mt-12 pt-8 border-t border-white/10 grid grid-cols-3 gap-6">
            <div>
              <p className="font-mono tabular-nums text-2xl font-semibold text-white">5</p>
              <p className="mt-1 text-xs text-slate-400">Blocos integrados</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl font-semibold text-white">3</p>
              <p className="mt-1 text-xs text-slate-400">Perfis de acesso</p>
            </div>
            <div>
              <p className="font-mono tabular-nums text-2xl font-semibold text-white">5s</p>
              <p className="mt-1 text-xs text-slate-400">Sincronização ativa</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3 text-xs text-slate-400">
          <span>Guarapari</span>
          <span aria-hidden="true">·</span>
          <span>Parati</span>
          <span aria-hidden="true">·</span>
          <span>Camboriú</span>
          <span aria-hidden="true">·</span>
          <span>Araruama</span>
          <span aria-hidden="true">·</span>
          <span>Central</span>
        </div>
      </aside>

      {/* Painel de formulário à direita */}
      <main className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-6 sm:p-10 xl:p-14">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 lg:hidden">
            <img
              src="/assets/aistudio/icon-192_e240df1b.png"
              alt="Ícone Manutenção OS"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="font-display text-base font-bold tracking-tight">
              Manutenção Condomínio
            </span>
          </div>
          <div className="hidden lg:block" />
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>

        <div className="w-full max-w-sm mx-auto my-auto py-10">
          <div className="mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Acessar sistema
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Entre com o usuário e a senha cadastrados pelo administrador.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <div>
              <label
                htmlFor="login-user"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Usuário
              </label>
              <input
                id="login-user"
                type="text"
                autoComplete="username"
                autoFocus
                value={usuario}
                onChange={(e) => setUsuario(e.target.value)}
                placeholder="Digite seu usuário"
                disabled={loading}
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-colors disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="login-pass"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Senha
              </label>
              <div className="relative">
                <input
                  id="login-pass"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="Digite sua senha"
                  disabled={loading}
                  className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-colors disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-9 w-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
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

            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 active:bg-blue-900 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verificando...
                </>
              ) : (
                <>
                  Entrar
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-xs text-slate-400 dark:text-slate-500 text-center lg:text-left">
          Acesso restrito a portarias, equipe de manutenção e administração.
        </p>
      </main>
    </div>
  );
}
