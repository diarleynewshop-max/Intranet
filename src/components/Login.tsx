import React, { useState, useEffect, lazy, Suspense } from 'react';
import { positionOptions, supabase } from '@/lib/supabase';
import {
  Lock,
  Mail,
  User,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Shield,
  FileText,
  Info,
  Scale,
  Building2,
  Briefcase,
  CalendarDays,
  Sparkles,
  Megaphone,
  Clock,
  MessageSquare,
  GraduationCap,
} from 'lucide-react';
import { OrbitaLogo } from './OrbitaLogo';
import { useI18n } from '@/lib/i18n';
import { LanguageSelector } from './LanguageSelector';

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

interface LoginProps {
  initialMessage?: string | null;
}

const onlyDigits = (value: string) => value.replace(/\D/g, '');

const formatCPF = (value: string) => {
  const digits = onlyDigits(value).slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
};

const formatCNPJ = (value: string) => {
  const digits = onlyDigits(value).slice(0, 14);
  return digits
    .replace(/(\d{2})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
};

export function Login({ initialMessage }: LoginProps) {
  const { t } = useI18n();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyCnpj, setCompanyCnpj] = useState('');
  const [cpf, setCpf] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [position, setPosition] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(initialMessage || null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showLgpdModal, setShowLgpdModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  useEffect(() => {
    if (initialMessage) setSuccessMsg(initialMessage);
  }, [initialMessage]);

  useEffect(() => {
    if (!googleClientId) return;

    const handleGoogleCredential = async (response: { credential?: string }) => {
      setLoading(true);
      setError(null);
      try {
        if (!response.credential) throw new Error('Google nao retornou credencial de login.');
        assertGoogleAudience(response.credential);

        const { error: oauthErr } = await supabase.auth.signInWithIdToken({
          provider: 'google',
          token: response.credential,
        });
        if (oauthErr) throw oauthErr;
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
        const cleanCpf = onlyDigits(cpf);
        const cleanCnpj = onlyDigits(companyCnpj);
        if (cleanCpf.length !== 11) throw new Error('CPF invalido. Informe os 11 digitos.');
        if (cleanCnpj.length !== 14) throw new Error('CNPJ invalido. Informe os 14 digitos.');

        const { error: requestErr } = await supabase.from('account_requests').insert({
          full_name: name.trim(),
          email: cleanEmail,
          company_name: companyName.trim(),
          company_cnpj: cleanCnpj,
          cpf: cleanCpf,
          birth_date: birthDate,
          position: position.trim(),
        });
        if (requestErr) {
          if (requestErr.code === '23505') {
            throw new Error('Ja existe uma solicitacao para este e-mail. Aguarde a aprovacao do admin.');
          }
          throw requestErr;
        }

        setSuccessMsg('Cadastro enviado para analise. Depois da aprovacao, entre com Google usando este mesmo e-mail.');
        setName('');
        setCompanyName('');
        setCompanyCnpj('');
        setCpf('');
        setBirthDate('');
        setPosition('');
        setIsSignUp(false);
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) throw signInErr;
      }
    } catch (err: unknown) {
      if (!isSignUp && cleanEmail) {
        void supabase.rpc('audit_login_failure', { attempted_email: cleanEmail });
      }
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
    <div className="min-h-screen bg-[#030712] flex items-center justify-center p-4 sm:p-6 lg:p-10 relative overflow-hidden">
      {/* Seletor Flutuante de Idioma no Topo */}
      <div className="absolute top-4 right-4 sm:top-6 sm:right-8 z-30 flex items-center gap-2">
        <LanguageSelector variant="segmented" />
      </div>

      {/* Background Orbital Blur Ambient Lights */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-blue-900/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Split-Screen Main Container */}
      <div className="max-w-6xl w-full relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center my-auto">
        {/* ============================================================== */}
        {/* LADO ESQUERDO: Apresentação Institucional e Logo Grande (PC)   */}
        {/* ============================================================== */}
        <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col space-y-6 text-left pr-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-xs font-semibold w-fit shadow-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t('login.platformBadge')}</span>
          </div>

          <div className="space-y-3">
            <OrbitaLogo size="xl" layout="horizontal" showSubtitle={true} suffix="Intranet" className="origin-left scale-105 mb-2" />
            <h2 className="text-3xl xl:text-4xl font-extrabold text-white tracking-tight leading-tight">
              {t('login.heroTitlePart1')} <span className="bg-gradient-to-r from-blue-400 via-indigo-300 to-cyan-400 bg-clip-text text-transparent">{t('login.heroTitleHighlight')}</span>.
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-lg">
              {t('login.heroDesc')}
            </p>
          </div>

          {/* Grid de 6 Pilares da Plataforma */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl bg-[#0b1428]/70 border border-[#172545] backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-blue-400 font-bold text-xs">
                <div className="p-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <Megaphone className="w-3.5 h-3.5" />
                </div>
                <span>{t('login.pilarMuralTitle')}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                {t('login.pilarMuralDesc')}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0b1428]/70 border border-[#172545] backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs">
                <div className="p-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20">
                  <CalendarDays className="w-3.5 h-3.5" />
                </div>
                <span>{t('login.pilarAgendaTitle')}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                {t('login.pilarAgendaDesc')}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0b1428]/70 border border-[#172545] backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-amber-400 font-bold text-xs">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <Clock className="w-3.5 h-3.5" />
                </div>
                <span>{t('login.pilarDpTitle')}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                {t('login.pilarDpDesc')}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0b1428]/70 border border-[#172545] backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <MessageSquare className="w-3.5 h-3.5" />
                </div>
                <span>{t('login.pilarChatTitle')}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                {t('login.pilarChatDesc')}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0b1428]/70 border border-[#172545] backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-purple-400 font-bold text-xs">
                <div className="p-1.5 rounded-lg bg-purple-500/10 border border-purple-500/20">
                  <GraduationCap className="w-3.5 h-3.5" />
                </div>
                <span>{t('login.pilarLmsTitle')}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                {t('login.pilarLmsDesc')}
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0b1428]/70 border border-[#172545] backdrop-blur-md space-y-1">
              <div className="flex items-center gap-2 text-pink-400 font-bold text-xs">
                <div className="p-1.5 rounded-lg bg-pink-500/10 border border-pink-500/20">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
                <span>{t('login.pilarGrisTitle')}</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-normal">
                {t('login.pilarGrisDesc')}
              </p>
            </div>
          </div>

          {/* Selo de Segurança e Criptografia */}
          <div className="flex items-center gap-3 pt-2 text-xs text-slate-400">
            <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
              <Shield className="w-4 h-4" />
              <span>Conformidade LGPD</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1.5 text-blue-400 font-medium">
              <Lock className="w-4 h-4" />
              <span>Criptografia de Ponta</span>
            </div>
            <span>•</span>
            <span className="text-slate-500">Acesso Corporativo Seguro</span>
          </div>
        </div>

        {/* ============================================================== */}
        {/* LADO DIREITO: Card de Login / Cadastro e Compliance             */}
        {/* ============================================================== */}
        <div className="w-full lg:col-span-6 xl:col-span-5 max-w-md mx-auto space-y-4">
          <div className="bg-[#0b1428]/90 backdrop-blur-xl rounded-3xl border border-[#172545] shadow-2xl shadow-black/80 overflow-hidden p-6 sm:p-8">
            {/* Header Branding no Mobile (oculto no desktop já que a esquerda tem a logo grande) */}
            <div className="flex flex-col items-center text-center mb-6 lg:hidden">
              <OrbitaLogo size="xl" layout="vertical" showSubtitle={true} suffix="Intranet" />
              <p className="text-xs text-slate-400 mt-3 max-w-xs">
                Plataforma Corporativa de Comunicação, Agenda e Gestão de Equipes
              </p>
            </div>

            {/* Cabeçalho exclusivo para Desktop no topo do card */}
            <div className="hidden lg:block mb-5">
              <h3 className="text-xl font-bold text-white tracking-tight">
                {isSignUp ? t('login.requestTitle') : t('login.welcomeTitle')}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isSignUp
                  ? t('login.requestSubtitle')
                  : t('login.welcomeSubtitle')}
              </p>
            </div>

            {/* Tab Toggle */}
            <div className="flex rounded-xl bg-[#070d1e] p-1 mb-5 border border-[#172545]">
              <button
                type="button"
                onClick={() => { setIsSignUp(false); setError(null); setSuccessMsg(null); }}
                className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all ${
                  !isSignUp ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t('login.tabSignIn')}
              </button>
              <button
                type="button"
                onClick={() => { setIsSignUp(true); setError(null); setSuccessMsg(null); }}
                className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-all ${
                  isSignUp ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t('login.tabSignUp')}
              </button>
            </div>

            {/* Google Sign-In via Google Identity Services */}
            {!isSignUp && googleClientId && (
              <div className="mb-5">
                <div id="googleButtonContainer" className="w-full flex justify-center min-h-[44px]"></div>
                <div className="relative flex items-center justify-center my-4">
                  <div className="border-t border-[#172545] w-full"></div>
                  <span className="bg-[#0b1428] px-3 text-[11px] text-slate-400 font-semibold uppercase tracking-wider absolute">
                    {t('login.orDivider')}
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
                  <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.fullNameLabel')}</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="text"
                      required
                      placeholder={t('login.fullNamePlaceholder')}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                    />
                  </div>
                </div>
              )}

              {isSignUp && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.companyLabel')}</label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        placeholder={t('login.companyPlaceholder')}
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.cnpjLabel')}</label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        maxLength={18}
                        placeholder={t('login.cnpjPlaceholder')}
                        value={companyCnpj}
                        onChange={(e) => setCompanyCnpj(formatCNPJ(e.target.value))}
                        className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.cpfLabel')}</label>
                      <input
                        type="text"
                        required
                        inputMode="numeric"
                        maxLength={14}
                        placeholder={t('login.cpfPlaceholder')}
                        value={cpf}
                        onChange={(e) => setCpf(formatCPF(e.target.value))}
                        className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.birthDateLabel')}</label>
                      <div className="relative">
                        <CalendarDays className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                        <input
                          type="date"
                          required
                          value={birthDate}
                          onChange={(e) => setBirthDate(e.target.value)}
                          className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-all"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.positionLabel')}</label>
                      <div className="relative">
                        <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                        <select
                          required
                          value={position}
                          onChange={(e) => setPosition(e.target.value)}
                          className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-all"
                        >
                          <option value="">{t('login.positionPlaceholder')}</option>
                          {positionOptions.map((option) => (
                            <option key={option} value={option}>{option}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.emailLabel')}</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="email"
                    required
                    placeholder={t('login.emailPlaceholder')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              {!isSignUp && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">{t('login.passwordLabel')}</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                    <input
                      type="password"
                      required
                      placeholder={t('login.passwordPlaceholder')}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50 active:scale-[0.98] cursor-pointer"
              >
                {loading ? t('common.loading') : isSignUp ? t('login.btnSignUp') : t('login.btnSignIn')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {!isSignUp && (
              <div className="mt-6 pt-5 border-t border-[#172545] text-center">
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  disabled={loading}
                  className="text-xs text-blue-400 hover:underline disabled:opacity-50 cursor-pointer"
                >
                  {t('login.forgotPassword')}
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
                className="text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5" /> {t('login.privacyPolicy')}
              </button>
              <button
                type="button"
                onClick={() => setShowLgpdModal(true)}
                className="text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Scale className="w-3.5 h-3.5" /> {t('login.lgpdNotice')}
              </button>
              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                className="text-blue-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" /> {t('login.termsOfUse')}
              </button>
              <span className="text-slate-500">Contato: diarley.newshop@gmail.com</span>
            </div>
          </div>

          {/* Developer Copyright / Credits */}
          <div className="text-center text-xs text-slate-500 pt-1 pb-4">
            <p>{t('common.developedBy')} <span className="text-slate-400 font-medium">Diarley Duarte</span></p>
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
