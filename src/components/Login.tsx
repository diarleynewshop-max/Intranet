import React, { useState } from 'react';
import { supabase, type Employee, type EmployeeRole } from '@/lib/supabase';
import { Building2, Lock, Mail, User, ShieldCheck, ArrowRight, CheckCircle2, UserCheck } from 'lucide-react';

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
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-slate-800 rounded-3xl border border-slate-700 shadow-2xl overflow-hidden p-8">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-2xl shadow-lg shadow-blue-500/20 mb-3 text-white">
            <Building2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Intranet Corporativa</h1>
          <p className="text-slate-400 text-sm mt-1">Acesse a plataforma de comunicação interna</p>
        </div>

        {/* Tab Toggle */}
        <div className="flex rounded-xl bg-slate-900/60 p-1 mb-6 border border-slate-700/50">
          <button
            type="button"
            onClick={() => { setIsSignUp(false); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
              !isSignUp ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => { setIsSignUp(true); setError(null); }}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
              isSignUp ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Cadastrar Novo Usuário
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
              <label className="block text-xs font-medium text-slate-300 mb-1">Nome Completo</label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  placeholder="Seu nome"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">E-mail Corporativo</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                placeholder="seu.email@empresa.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Senha</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900/80 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          {isSignUp && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nível / Cargo</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as EmployeeRole)}
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="admin">Administrador</option>
                  <option value="gerente">Gerente</option>
                  <option value="supervisor">Supervisor</option>
                  <option value="operador">Operador</option>
                  <option value="funcionario">Funcionário</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Departamento</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-500/25 transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
          >
            {loading ? 'Processando...' : isSignUp ? 'Criar Conta' : 'Entrar no Sistema'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Quick Demo Login */}
        <div className="mt-8 pt-6 border-t border-slate-700/60">
          <p className="text-xs font-medium text-slate-400 text-center mb-3 flex items-center justify-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-blue-400" />
            Acesso Rápido para Demonstração (Sem Senha)
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleQuickLogin('admin')}
              className="py-2 px-2 bg-slate-900/90 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 hover:text-white text-xs font-medium text-center transition-all"
            >
              👑 Admin
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('gerente')}
              className="py-2 px-2 bg-slate-900/90 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 hover:text-white text-xs font-medium text-center transition-all"
            >
              👔 Gerente
            </button>
            <button
              type="button"
              onClick={() => handleQuickLogin('funcionario')}
              className="py-2 px-2 bg-slate-900/90 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 hover:text-white text-xs font-medium text-center transition-all"
            >
              👤 Operador
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
