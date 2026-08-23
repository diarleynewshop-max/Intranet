import React, { useState, useEffect, lazy, Suspense } from 'react';
import { supabase } from '@/lib/supabase';
import { Lock, Mail, User, ShieldCheck, ArrowRight, CheckCircle2, Shield, FileText, Info, Scale } from 'lucide-react';
import { OrbitaLogo } from './OrbitaLogo';

const PrivacyPolicyModal = lazy(() => import('./LegalModals').then((m) => ({ default: m.PrivacyPolicyModal })));
const TermsModal = lazy(() => import('./LegalModals').then((m) => ({ default: m.TermsModal })));
const LgpdModal = lazy(() => import('./LegalModals').then((m) => ({ default: m.LgpdModal })));

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || import.meta.env.GOOGLE_CLIENT_ID || '';

function decodeJwtPayload(token: string): { aud?: string | string[] } {
  const payload = token.split('.')[1];
  if (!payload) throw new Error('Token Google invalido.');

  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  const normalized = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const decoded = atob(normalized);
  const json = decodeURIComponent(
    Array.from(decoded, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`).join('')
  );

  return JSON.parse(json);
}

function assertGoogleAudience(token: string) {
  const payload = decodeJwtPayload(token);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud].filter(Boolean);

  if (!audiences.includes(googleClientId)) {
    throw new Error(
      'Login Google com Client ID diferente do configurado no Supabase. Confira VITE_GOOGLE_CLIENT_ID e Auth > Providers > Google.'
    );
  }
}

function getErrorMessage(err: unknown, fallback: string) {
  const normalize = (message: string) => {
    if (message.includes('Provider') && message.includes('is not enabled')) {
      return 'Login Google nao habilitado no Supabase self-hosted. Configure GOTRUE_EXTERNAL_GOOGLE_ENABLED, CLIENT_ID e SECRET no container Auth.';
    }
    return message;
  };

  if (err instanceof Error) return normalize(err.message);
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const message = (err as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return normalize(message);
  }
  return fallback;
}

export function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Geral');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showLgpdModal, setShowLgpdModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  useEffect(() => {
    if (!googleClientId) return;

    const handleGoogleCredential = async (response: { credential?: string }) => {
      setLoading(true);
      setError(null);
      try {
        if (!response.credential) throw new Error('Google nao retornou credencial de login.');
        /*
          O ID token vai para o Supabase, que confere a assinatura junto ao
          Google. Antes o app apenas decodificava o payload no navegador e
          confiava nele — dava para forjar um e entrar como qualquer pessoa.
        */
        assertGoogleAudience(response.credential);

        const { error: oauthErr } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: response.credential,
        });
        if (oauthErr) throw oauthErr;
        // A sessão dispara onAuthStateChange no App, que carrega o colaborador.
      } catch (err: unknown) {
        setError(getErrorMessage(err, 'Erro ao realizar autenticacao com o Google.'));
      } finally {
        setLoading(false);
      }
    };

    const initializeGoogleButton = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredential,
          use_fedcm_for_prompt: true,
        });

        const btnDiv = document.getElementById('googleButtonContainer');
        if (btnDiv) {
          btnDiv.innerHTML = '';
          window.google.accounts.id.renderButton(btnDiv, {
            theme: 'outline',
            size: 'large',
            width: 380,
            text: 'continue_with',
            shape: 'rectangular',
          });
        }
      }
    };

    if (window.google?.accounts?.id) {
      initializeGoogleButton();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
      const script = existingScript ?? document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initializeGoogleButton;
      if (!existingScript) document.body.appendChild(script);
    }

    return () => {
      window.google?.accounts?.id?.cancel?.();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();

    try {
      if (isSignUp) {
        /*
          O papel NÃO vem do cliente: o trigger handle_new_auth_user cria todo
          mundo como 'funcionario'. Promoção é feita por um admin.
        */
        const { error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { name: name.trim(), department: department.trim() } },
        });
        if (signUpErr) throw signUpErr;

        setSuccessMsg('Conta criada. Confirme o e-mail enviado antes do primeiro acesso.');
        setIsSignUp(false);
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) throw signInErr;
        // Sessão criada; o App reage via onAuthStateChange.
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Erro ao realizar autenticacao.'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Informe seu e-mail corporativo para receber o link de redefinição.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin,
      });
      if (resetErr) throw resetErr;
      setSuccessMsg('Enviamos um link de redefinição para o seu e-mail.');
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Nao foi possivel enviar o link de redefinicao.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#030712] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Orbital Blur Ambient Lights */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-900/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Main Container */}
      <div className="max-w-md w-full relative z-10 space-y-4">
        <div className="bg-[#0b1428]/90 backdrop-blur-xl rounded-3xl border border-[#172545] shadow-2xl shadow-black/80 overflow-hidden p-8">
          {/* Header Branding */}
          <div className="flex flex-col items-center text-center mb-6">
            <OrbitaLogo size="xl" layout="vertical" showSubtitle={true} suffix="Intranet" />
            <p className="text-xs text-slate-400 mt-3 max-w-xs">
              Plataforma Corporativa de Comunicação, Agenda e Gestão de Equipes
            </p>
          </div>

          {/* Tab Toggle */}
          <div className="flex rounded-xl bg-[#070d1e] p-1 mb-6 border border-[#172545]">
            <button
              type="button"
              onClick={() => { setIsSignUp(false); setError(null); }}
              className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all ${
                !isSignUp ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => { setIsSignUp(true); setError(null); }}
              className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all ${
                isSignUp ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Cadastrar Conta
            </button>
          </div>

          {/* Google Identity Sign-In Button Container */}
          {googleClientId && (
            <div className="mb-5">
              <div id="googleButtonContainer" className="w-full flex justify-center min-h-[44px]"></div>
              <div className="relative flex items-center justify-center my-4">
                <div className="border-t border-[#172545] w-full"></div>
                <span className="bg-[#0b1428] px-3 text-[11px] text-slate-400 font-semibold uppercase tracking-wider absolute">
                  ou via credenciais
                </span>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-4 p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Nome Completo</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="Seu nome completo"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">E-mail Corporativo</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  placeholder="seu.email@empresa.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Senha de Acesso</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            {isSignUp && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Departamento</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-all"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  O nível de acesso é definido pelo administrador após o cadastro.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
            >
              {loading ? 'Aguarde...' : isSignUp ? 'Criar Minha Conta' : 'Entrar na Órbita'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {!isSignUp && (
            <div className="mt-6 pt-5 border-t border-[#172545] text-center">
              <button
                type="button"
                onClick={handleForgotPassword}
                disabled={loading}
                className="text-xs text-blue-400 hover:underline disabled:opacity-50"
              >
                Esqueci minha senha
              </button>
            </div>
          )}
        </div>

        {/* Public Informational & Compliance Section for Google Verification */}
        <div className="bg-[#0b1428]/60 backdrop-blur-md rounded-2xl border border-[#172545]/60 p-4 text-xs text-slate-400 space-y-2">
          <div className="flex items-center gap-2 text-slate-200 font-semibold">
            <Info className="w-4 h-4 text-blue-400 shrink-0" />
            <span>Sobre o Órbita Intranet</span>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            O <strong>Órbita Intranet</strong> é uma plataforma integrada de gestão empresarial e comunicação interna corporativa. A integração com o <strong>Google Agenda</strong> permite sincronizar compromissos, reuniões e eventos corporativos com a conta Google dos colaboradores.
          </p>
          <div className="pt-2 border-t border-[#172545]/40 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setShowPrivacyModal(true)}
              className="text-blue-400 hover:underline flex items-center gap-1"
            >
              <Shield className="w-3.5 h-3.5" /> Política de Privacidade
            </button>
            <button
              type="button"
              onClick={() => setShowLgpdModal(true)}
              className="text-emerald-400 hover:underline flex items-center gap-1"
            >
              <Scale className="w-3.5 h-3.5" /> LGPD
            </button>
            <button
              type="button"
              onClick={() => setShowTermsModal(true)}
              className="text-blue-400 hover:underline flex items-center gap-1"
            >
              <FileText className="w-3.5 h-3.5" /> Termos de Uso
            </button>
            <span className="text-slate-500">Contato: diarley.newshop@gmail.com</span>
          </div>
        </div>
      </div>

      {/* Modais Legais e LGPD */}
      <Suspense fallback={null}>
        <PrivacyPolicyModal isOpen={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} />
        <LgpdModal isOpen={showLgpdModal} onClose={() => setShowLgpdModal(false)} />
        <TermsModal isOpen={showTermsModal} onClose={() => setShowTermsModal(false)} />
      </Suspense>
    </div>
  );
}
