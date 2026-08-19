import React, { useState } from 'react';
import { supabase, type Employee, type EmployeeRole } from '@/lib/supabase';
import { Lock, Mail, User, ShieldCheck, ArrowRight, CheckCircle2, UserCheck } from 'lucide-react';
import { OrbitaLogo } from './OrbitaLogo';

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    try {
      if (isSignUp) {
        // Register in Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name, role, department },
          },
        });

        if (authError) throw authError;

        // Create or update employee record in database
        const userId = authData.user?.id;
        const { data: existingEmp } = await supabase
          .from('employees')
          .select('*')
          .eq('email', email)
          .maybeSingle();

        let emp: Employee;
        if (existingEmp) {
          const { data: updated, error: updateErr } = await supabase
            .from('employees')
            .update({ user_id: userId, name, role, department })
            .eq('id', existingEmp.id)
            .select('*')
            .single();
          if (updateErr) throw updateErr;
          emp = updated as Employee;
        } else {
          const { data: inserted, error: insertErr } = await supabase
            .from('employees')
            .insert({ user_id: userId, email, name, role, department })
            .select('*')
            .single();
          if (insertErr) throw insertErr;
          emp = inserted as Employee;
        }

        setSuccessMsg('Conta criada com sucesso! Faça login abaixo.');
        setIsSignUp(false);
      } else {
        // Login with Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (authError) {
          // If auth fails, fallback search by email in employees table (for demo accounts)
          const matched = employees.find((e) => e.email.toLowerCase() === email.toLowerCase());
          if (matched) {
            onLoginSuccess(matched);
            return;
          }
          throw authError;
        }

        // Fetch employee by email or user_id
        const { data: empData } = await supabase
          .from('employees')
          .select('*')
          .or(`user_id.eq.${authData.user.id},email.eq.${authData.user.email}`)
          .maybeSingle();

        if (empData) {
          onLoginSuccess(empData as Employee);
        } else {
          // Fallback create employee record if missing
          const { data: newEmp } = await supabase
            .from('employees')
            .insert({
              user_id: authData.user.id,
              email: authData.user.email!,
              name: authData.user.user_metadata?.name || email.split('@')[0],
              role: 'funcionario',
              department: 'Geral',
            })
            .select('*')
            .single();
          if (newEmp) onLoginSuccess(newEmp as Employee);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Erro ao realizar autenticação.');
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
    <div className="min-h-screen bg-[#030712] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background Orbital Blur Ambient Lights */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-900/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="max-w-md w-full bg-[#0b1428]/90 backdrop-blur-xl rounded-3xl border border-[#172545] shadow-2xl shadow-black/80 overflow-hidden p-8 relative z-10">
        {/* Header Branding */}
        <div className="flex flex-col items-center text-center mb-8">
          <OrbitaLogo size="xl" layout="vertical" showSubtitle={true} />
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
        <div className="mt-8 pt-6 border-t border-[#172545]">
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
    </div>
  );
}

