import { useState, useEffect } from 'react';
import { Plus, X, Mail, Trash2, Shield, Crown, User, ChevronDown, ChevronRight, Building2 } from 'lucide-react';
import { supabase, type Employee, type EmployeeRole, type Company, roleLabels, roleColors, roleOrder, roleHierarchy } from '@/lib/supabase';

interface Props {
  employees: Employee[];
  onRefresh: () => void;
}

export function Employees({ employees, onRefresh }: Props) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', role: 'operador' as EmployeeRole, department: '', position: '', companyId: '' });
  const [submitting, setSubmitting] = useState(false);
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('companies').select('*').order('name');
      if (data) setCompanies(data as Company[]);
    })();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    setSubmitting(true);
    await supabase.from('employees').insert({
      name: form.name.trim(),
      email: form.email.trim(),
      role: form.role,
      department: form.department.trim() || 'Geral',
      position: form.position.trim() || null,
      company_id: form.companyId || null,
    });
    setForm({ name: '', email: '', role: 'operador', department: '', position: '', companyId: '' });
    setShowForm(false);
    setSubmitting(false);
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('employees').delete().eq('id', id);
    onRefresh();
  };

  const handleRoleChange = async (emp: Employee, newRole: EmployeeRole) => {
    await supabase.from('employees').update({ role: newRole }).eq('id', emp.id);
    onRefresh();
  };

  const handleCompanyChange = async (emp: Employee, companyId: string) => {
    await supabase.from('employees').update({ company_id: companyId || null }).eq('id', emp.id);
    onRefresh();
  };

  const toggleCompany = (companyId: string) => {
    setExpandedCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(companyId)) next.delete(companyId);
      else next.add(companyId);
      return next;
    });
  };

  const roleIcon = (role: EmployeeRole) => {
    if (role === 'admin') return <Crown className="w-3.5 h-3.5" />;
    if (role === 'gerente') return <Shield className="w-3.5 h-3.5" />;
    if (role === 'supervisor') return <Shield className="w-3.5 h-3.5" />;
    return <User className="w-3.5 h-3.5" />;
  };

  // Group employees by company
  const byCompany: Record<string, Employee[]> = {};
  const noCompany: Employee[] = [];
  employees.forEach((e) => {
    if (e.company_id) {
      if (!byCompany[e.company_id]) byCompany[e.company_id] = [];
      byCompany[e.company_id].push(e);
    } else {
      noCompany.push(e);
    }
  });

  // Sort employees within each company by hierarchy (highest first)
  const sortByHierarchy = (emps: Employee[]) =>
    [...emps].sort((a, b) => roleHierarchy[b.role] - roleHierarchy[a.role] || a.name.localeCompare(b.name));

  const renderEmployeeCard = (emp: Employee, level: number = 0) => (
    <div
      key={emp.id}
      className="bg-[#0b1428] rounded-xl border border-[#172545] p-4 hover:border-blue-500/30 transition-all shadow-md group"
      style={{ marginLeft: `${level * 20}px` }}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-sm shrink-0 border border-blue-400/30">
          {emp.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-white text-sm truncate">{emp.name}</h3>
          <p className="text-xs text-slate-400 truncate flex items-center gap-1 mt-0.5">
            <Mail className="w-3 h-3" />
            {emp.email}
          </p>
          {emp.position && <p className="text-xs text-slate-400 mt-0.5 font-medium">{emp.position}</p>}
          <div className="flex items-center gap-2 mt-2">
            <span className={`text-[11px] px-2.5 py-0.5 rounded-full border flex items-center gap-1 font-semibold ${roleColors[emp.role]}`}>
              {roleIcon(emp.role)}
              {roleLabels[emp.role]}
            </span>
          </div>
        </div>
        <button
          onClick={() => handleDelete(emp.id)}
          className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {/* Role changer */}
      <div className="mt-3 pt-3 border-t border-[#172545] space-y-2">
        <div className="flex items-center gap-1 flex-wrap">
          {roleOrder.map((r) => (
            <button
              key={r}
              onClick={() => handleRoleChange(emp, r)}
              className={`text-[11px] px-2 py-1 rounded-lg font-semibold transition-all ${
                emp.role === r
                  ? roleColors[r] + ' border shadow-xs'
                  : 'text-slate-400 hover:bg-[#121f3f]'
              }`}
            >
              {roleLabels[r]}
            </button>
          ))}
        </div>
        {/* Company selector */}
        <select
          value={emp.company_id || ''}
          onChange={(e) => handleCompanyChange(emp, e.target.value)}
          className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[#1e2d54] bg-[#070d1e] text-slate-200 focus:outline-none focus:border-blue-500"
        >
          <option value="">Sem empresa</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Equipe & Hierarquia</h1>
          <p className="text-slate-400 text-sm mt-1">Gestão de colaboradores da Órbita organizada por empresas e cargos.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all"
        >
          <Plus className="w-4 h-4" />
          Novo Funcionário
        </button>
      </div>

      {/* Hierarchy legend */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Níveis de Hierarquia (do maior para o menor)</h2>
        <div className="flex flex-wrap gap-2">
          {roleOrder.map((r, i) => (
            <div key={r} className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold ${roleColors[r]}`}>
                {roleIcon(r)}
                {roleLabels[r]}
              </div>
              {i < roleOrder.length - 1 && <span className="text-slate-600 text-xs">→</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Employees grouped by company with hierarchy tree */}
      <div className="space-y-4">
        {companies.map((c) => {
          const emps = sortByHierarchy(byCompany[c.id] || []);
          const isExpanded = expandedCompanies.has(c.id);
          return (
            <div key={c.id} className="bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden shadow-xl">
              <button
                onClick={() => toggleCompany(c.id)}
                className="w-full flex items-center justify-between p-4 hover:bg-[#121f3f] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shrink-0 border border-blue-400/30">
                    <Building2 className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-bold text-white text-base">{c.name}</h3>
                    <p className="text-xs text-slate-400">
                      {c.code && `${c.code} · `}
                      {emps.length} funcionário(s)
                    </p>
                  </div>
                </div>
                {isExpanded ? <ChevronDown className="w-5 h-5 text-slate-400" /> : <ChevronRight className="w-5 h-5 text-slate-400" />}
              </button>
              {isExpanded && (
                <div className="p-4 pt-0 space-y-3">
                  {emps.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">Nenhum funcionário nesta empresa.</p>
                  ) : (
                    emps.map((emp, idx) => {
                      const prevRole = idx > 0 ? emps[idx - 1].role : null;
                      const level = prevRole && roleHierarchy[prevRole] > roleHierarchy[emp.role] ? 1 : 0;
                      return renderEmployeeCard(emp, level);
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Employees without company */}
        {noCompany.length > 0 && (
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden shadow-xl">
            <div className="p-4 border-b border-[#172545]">
              <h3 className="font-bold text-white text-sm">Sem empresa vinculada</h3>
              <p className="text-xs text-slate-400">{noCompany.length} funcionário(s)</p>
            </div>
            <div className="p-4 space-y-3">
              {sortByHierarchy(noCompany).map((emp) => renderEmployeeCard(emp, 0))}
            </div>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Cadastrar Funcionário</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-[#142347] text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nome Completo</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Nome completo do colaborador"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">E-mail Corporativo</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="email@empresa.com"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Empresa / Loja</label>
                <select
                  value={form.companyId}
                  onChange={(e) => setForm({ ...form, companyId: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                >
                  <option value="">Sem empresa</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nível / Perfil</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as EmployeeRole })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  >
                    {roleOrder.map((r) => (
                      <option key={r} value={r}>{roleLabels[r]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Departamento</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="Ex: Vendas"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Cargo Específico</label>
                <input
                  type="text"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: Gerente da Loja 1"
                />
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 text-sm font-medium hover:bg-[#121f3f] transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50"
                >
                  {submitting ? 'Adicionando...' : 'Adicionar Colaborador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

