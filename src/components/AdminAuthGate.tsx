import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import type { ThemeMode } from '../lib/theme';
import { LaBelleLogo } from './LaBelleLogo';
import { ThemeToggleButton } from './ThemeToggleButton';

interface AdminAuthGateProps {
  brandName: string;
  logoUrl?: string;
  logoScale?: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onGoogleSignIn: () => Promise<void>;
  onLocalAuthSuccess: (token: string, admin: { email: string; name: string }) => void;
  onBackToCatalog: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  brandName,
  logoUrl,
  logoScale,
  theme,
  onToggleTheme,
  onGoogleSignIn,
  onLocalAuthSuccess,
  onBackToCatalog,
}) => {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [name, setName] = useState('Administradora LA’BELLE');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth/status')
      .then((r) => r.json())
      .then((d: { configured?: boolean; adminEmail?: string }) => {
        setConfigured(Boolean(d.configured));
        if (d.adminEmail) setEmail(d.adminEmail);
      })
      .catch(() => setConfigured(false));
  }, []);

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o login Google. Verifique se o pop-up não foi bloqueado.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleLocalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password || password.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (!configured && password !== confirmPassword) {
      setError('As senhas informadas não coincidem.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = configured ? '/api/auth/login' : '/api/auth/setup';
      const body = configured ? { password } : { name, email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as {
        token?: string;
        admin?: { email: string; name: string };
        error?: string;
      };
      if (!res.ok || !data.token || !data.admin) {
        setError(data.error || 'Credenciais inválidas.');
        return;
      }
      onLocalAuthSuccess(data.token, data.admin);
    } catch {
      setError('Erro ao conectar com o servidor de autenticação.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-surface border border-line rounded-2xl p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao Catálogo
          </button>
          <div className="flex items-center gap-2">
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
            <ShieldCheck className="w-5 h-5 text-brand-kicker" aria-hidden="true" />
          </div>
        </div>

        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <LaBelleLogo logoUrl={logoUrl} brandName={brandName} logoScale={logoScale} />
          </div>
          <h1 className="font-editorial text-2xl font-semibold text-ink">
            Painel Administrativo
          </h1>
          <p className="text-xs text-ink-secondary leading-relaxed">
            Acesso protegido para gestão do catálogo, Central de IAs, Estúdio Criativo e atendimento WhatsApp.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="text-xs text-[#991B1B] dark:text-[#FCA5A5] bg-[#FEF2F2] dark:bg-[#3A161D] border border-[#FECACA] dark:border-[#7F1D1D] rounded-xl p-3"
          >
            {error}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-brand text-white text-sm font-semibold hover:bg-brand-hover disabled:opacity-60 transition-colors"
          >
            <Lock className="w-4 h-4" />
            Entrar com Conta Google (Nuvem Firestore)
          </button>
          <p className="text-[11px] text-center text-ink-muted">
            Recomendado: sincroniza todos os produtos, pedidos e artes diretamente no banco de dados Firebase.
          </p>
        </div>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-line" />
          <span className="shrink mx-3 text-[11px] text-ink-muted">ou acesso com senha local</span>
          <div className="flex-grow border-t border-line" />
        </div>

        <form onSubmit={handleLocalSubmit} className="space-y-3.5">
          {configured === false && (
            <>
              <p className="text-xs text-brand-ink bg-surface-alt border border-line-strong rounded-xl p-3">
                Primeiro acesso detectado: defina sua senha pessoal de administradora. Nenhuma senha padrão é utilizada.
              </p>
              <div>
                <label htmlFor="admin-name" className="block text-xs font-medium text-ink-secondary mb-1">
                  Nome da Administradora
                </label>
                <input
                  id="admin-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
                />
              </div>
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-ink-secondary mb-1">
                  E-mail Administrativo
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contato@labelle.com.br"
                  className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="admin-password" className="block text-xs font-medium text-ink-secondary mb-1">
              {configured ? 'Senha Administrativa' : 'Criar Senha Segura (mín. 6 caracteres)'}
            </label>
            <input
              id="admin-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
            />
          </div>

          {configured === false && (
            <div>
              <label htmlFor="admin-password-confirm" className="block text-xs font-medium text-ink-secondary mb-1">
                Confirmar Senha
              </label>
              <input
                id="admin-password-confirm"
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2 text-sm border border-line-strong rounded-lg focus:outline-none focus:border-brand"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading || configured === null}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-line-strong bg-surface text-brand-ink text-sm font-semibold hover:bg-surface-alt disabled:opacity-60 transition-colors"
          >
            <KeyRound className="w-4 h-4" />
            {configured ? 'Entrar com Senha' : 'Configurar Administrador Inicial'}
          </button>
        </form>
      </div>
    </div>
  );
};
