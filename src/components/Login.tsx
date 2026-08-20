import React, { useState, useEffect } from 'react';
import { supabase, type Employee, type EmployeeRole } from '@/lib/supabase';
import { Lock, Mail, User, ShieldCheck, ArrowRight, CheckCircle2, UserCheck, Shield, FileText, Info, Calendar, Scale } from 'lucide-react';
import { OrbitaLogo } from './OrbitaLogo';
import { PrivacyPolicyModal, TermsModal, LgpdModal } from './LegalModals';

declare global {
  interface Window {
    google?: any;
  }
}

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || import.meta.env.GOOGLE_CLIENT_ID;

interface LoginProps {
  onLoginSuccess: (employee: Employee) => void;
  employees: Employee[];
}

export function Login({ onLoginSuccess, employees }: LoginProps) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<EmployeeRole>('funcionario');
  const [department, setDepartment] = useState('Geral');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [showLgpdModal, setShowLgpdModal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  useEffect(() => {
    if (!googleClientId) return;

    const handleGoogleCredential = async (response: any) => {
      setLoading(true);
      setError(null);
      try {
        const base64Url = response.credential.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const jsonPayload = decodeURIComponent(
          atob(base64)
            .split('')
            .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
            .join('')
        );
        const payload = JSON.parse(jsonPayload);

        if (!payload.email) throw new Error('E-mail não retornado pelo Google.');

        const cleanEmail = payload.email.trim().toLowerCase();

        // Check if employee exists in PostgreSQL employees table
        const { data: existingEmp, error: searchErr } = await supabase
          .from('employees')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (searchErr) throw searchErr;

        let emp: Employee;
        if (existingEmp) {
          if (payload.picture && !existingEmp.avatar_url) {
            await supabase.from('employees').update({ avatar_url: payload.picture }).eq('id', existingEmp.id);
          }
          emp = existingEmp as Employee;
        } else {
          // Create new employee automatically in Postgres
          const { data: inserted, error: insertErr } = await supabase
            .from('employees')
            .insert({
              email: cleanEmail,
              name: payload.name || cleanEmail.split('@')[0],
              avatar_url: payload.picture || null,
              role: 'funcionario',
              department: 'Geral',
            })
            .select('*')
            .single();

          if (insertErr) throw insertErr;
          emp = inserted as Employee;
        }

        onLoginSuccess(emp);
      } catch (err: any) {
        setError(err.message || 'Erro ao realizar autenticação com o Google.');
      } finally {
        setLoading(false);
      }
    };

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.initialize({
          client_id: googleClientId,
          callback: handleGoogleCredential,
        });

        const btnDiv = document.getElementById('googleButtonContainer');
        if (btnDiv) {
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
    document.body.appendChild(script);

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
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
        // Direct Postgres SignUp into employees table
        const { data: existingEmp, error: searchErr } = await supabase
          .from('employees')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (searchErr) throw searchErr;

        let emp: Employee;
        if (existingEmp) {
          const { data: updated, error: updateErr } = await supabase
            .from('employees')
            .update({
              password,
              name: name.trim(),
              role,
              department: department.trim(),
            })
            .eq('id', existingEmp.id)
            .select('*')
            .single();

          if (updateErr) throw updateErr;
          emp = updated as Employee;
        } else {
          const { data: inserted, error: insertErr } = await supabase
            .from('employees')
            .insert({
              email: cleanEmail,
              password,
              name: name.trim(),
              role,
              department: department.trim(),
            })
            .select('*')
            .single();

          if (insertErr) throw insertErr;
          emp = inserted as Employee;
        }

        setSuccessMsg('Conta criada com sucesso no banco de dados! Você já pode entrar.');
        setIsSignUp(false);
      } else {
        // Direct Postgres SignIn query on employees table
        const { data: empData, error: fetchErr } = await supabase
          .from('employees')
          .select('*')
          .eq('email', cleanEmail)
          .maybeSingle();

        if (fetchErr) throw fetchErr;

        if (empData) {
          if (empData.password && empData.password !== password) {
            throw new Error('Senha incorreta. Verifique suas credenciais.');
          }
          onLoginSuccess(empData as Employee);
          return;
        }

        // Fallback match in demo list
        const matched = employees.find((e) => e.email.toLowerCase() === cleanEmail);
        if (matched) {
          onLoginSuccess(matched);
          return;
        }

        throw new Error('Usuário não encontrado. Verifique seu e-mail ou crie uma conta.');
      }
    } catch (err: any) {
      setError(err.message || 'Erro ao realizar autenticação no banco de dados.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (demoRole: EmployeeRole) => {
    const matched = employees.find((e) => e.role === demoRole) || employees[0];
    if (matched) {
      onLoginSuccess(matched);
    } else {
      const fallback: Employee = {
        id: 'demo-id',
        name: demoRole === 'admin' ? 'Administrador Demo' : 'Funcionário Demo',
        email: `${demoRole}@empresa.com`,
        role: demoRole,
        department: 'Diretoria',
        position: 'Gestão',
        company_id: null,
        avatar_url: null,
        created_at: new Date().toISOString(),
      };
      onLoginSuccess(fallback);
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Nível / Cargo</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as EmployeeRole)}
                    className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-all"
                  >
                    <option value="admin">Administrador</option>
                    <option value="gerente">Gerente</option>
                    <option value="supervisor">Supervisor</option>
                    <option value="operador">Operador</option>
                    <option value="funcionario">Funcionário</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Departamento</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full bg-[#070d1e] border border-[#1e2d54] rounded-xl px-3 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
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

          {/* Quick Demo Login */}
          <div className="mt-6 pt-5 border-t border-[#172545]">
            <p className="text-xs font-medium text-slate-400 text-center mb-3 flex items-center justify-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-blue-400" />
              Acesso Rápido para Demonstração
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin('admin')}
                className="py-2 px-2 bg-[#070d1e] hover:bg-[#142347] border border-[#1e2d54] rounded-xl text-slate-300 hover:text-white text-xs font-medium text-center transition-all"
              >
                👑 Admin
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin('gerente')}
                className="py-2 px-2 bg-[#070d1e] hover:bg-[#142347] border border-[#1e2d54] rounded-xl text-slate-300 hover:text-white text-xs font-medium text-center transition-all"
              >
                👔 Gerente
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin('funcionario')}
                className="py-2 px-2 bg-[#070d1e] hover:bg-[#142347] border border-[#1e2d54] rounded-xl text-slate-300 hover:text-white text-xs font-medium text-center transition-all"
              >
                👤 Operador
              </button>
            </div>
          </div>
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
      <PrivacyPolicyModal isOpen={showPrivacyModal} onClose={() => setShowPrivacyModal(false)} />
      <LgpdModal isOpen={showLgpdModal} onClose={() => setShowLgpdModal(false)} />
      <TermsModal isOpen={showTermsModal} onClose={() => setShowTermsModal(false)} />
    </div>
  );
}

