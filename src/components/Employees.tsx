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
      className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow group"
      style={{ marginLeft: `${level * 20}px` }}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-semibold text-sm shrink-0">
          {emp.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-slate-800 text-sm truncate">{emp.name}</h3>
          <p className="text-xs text-slate-400 truncate flex items-center gap-1 mt-0.5">
            <Mail className="w-3 h-3" />
            {emp.email}
          </p>
          {emp.position && <p className="text-xs text-slate-500 mt-0.5">{emp.position}</p>}
          <div className="flex items-center gap-2 mt-2">
            <span className={`text-xs px-2 py-0.5 rounded-full border flex items-center gap-1 ${roleColors[emp.role]}`}>
              {roleIcon(emp.role)}
              {roleLabels[emp.role]}
            </span>
          </div>
        </div>
        <button
          onClick={() => handleDelete(emp.id)}
          className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
      {/* Role changer */}
      <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
        <div className="flex items-center gap-1 flex-wrap">
          {roleOrder.map((r) => (
            <button
              key={r}
              onClick={() => handleRoleChange(emp, r)}
              className={`text-xs px-2 py-1 rounded-lg font-medium transition-all ${
                emp.role === r
                  ? roleColors[r] + ' border'
                  : 'text-slate-400 hover:bg-slate-50'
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
          className="w-full text-xs px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-600 focus:outline-none focus:ring-1 focus:ring-blue-400"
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
          <h1 className="text-2xl font-bold text-slate-800">Funcionários</h1>
          <p className="text-slate-500 mt-1">Equipe organizada por empresa com níveis de hierarquia.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20"
        >
          <Plus className="w-5 h-5" />
          Novo Funcionário
        </button>
      </div>

      {/* Hierarchy legend */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h2 className="text-sm font-semibold text-slate-500 mb-3">Níveis de Hierarquia (do maior para o menor)</h2>
        <div className="flex flex-wrap gap-2">
          {roleOrder.map((r, i) => (
            <div key={r} className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm ${roleColors[r]}`}>
                {roleIcon(r)}
                {roleLabels[r]}
              </div>
              {i < roleOrder.length - 1 && <span className="text-slate-300 text-xs">→</span>}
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
            <div key={c.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <button
                onClick={() => toggleCompany(c.id)}
                className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-slate-800">{c.name}</h3>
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
                    <p className="text-sm text-slate-400 py-4 text-center">Nenhum funcionário nesta empresa.</p>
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
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-700 text-sm">Sem empresa vinculada</h3>
              <p className="text-xs text-slate-400">{noCompany.length} funcionário(s)</p>
            </div>
            <div className="p-4 space-y-3">
              {sortByHierarchy(noCompany).map((emp) => renderEmployeeCard(emp, 0))}
            </div>
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-800">Novo Funcionário</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Nome</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Nome completo"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">E-mail</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="email@empresa.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Empresa / Loja</label>
                <select
                  value={form.companyId}
                  onChange={(e) => setForm({ ...form, companyId: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
                >
                  <option value="">Sem empresa</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Nível</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as EmployeeRole })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
                  >
                    {roleOrder.map((r) => (
                      <option key={r} value={r}>{roleLabels[r]}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Departamento</label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                    placeholder="Ex: Vendas"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Cargo</label>
                <input
                  type="text"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Ex: Gerente Loja 1"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Adicionando...' : 'Adicionar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
