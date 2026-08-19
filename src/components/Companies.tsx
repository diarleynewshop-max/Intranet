import { useEffect, useState, useCallback } from 'react';
import { Plus, Building2, Trash2, X, MapPin, Pencil, Users } from 'lucide-react';
import { supabase, type Company, type Employee } from '@/lib/supabase';

interface Props {
  onEdit?: (company: Company) => void;
  employees: Employee[];
  onRefresh: () => void;
}

export function Companies({ employees, onRefresh }: Props) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [form, setForm] = useState({ name: '', code: '', address: '' });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('companies').select('*').order('name');
    setCompanies((data || []) as Company[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSubmitting(true);
    if (editing) {
      await supabase.from('companies').update({
        name: form.name.trim(),
        code: form.code.trim() || null,
        address: form.address.trim() || null,
      }).eq('id', editing.id);
    } else {
      await supabase.from('companies').insert({
        name: form.name.trim(),
        code: form.code.trim() || null,
        address: form.address.trim() || null,
      });
    }
    setForm({ name: '', code: '', address: '' });
    setEditing(null);
    setShowForm(false);
    setSubmitting(false);
    load();
  };

  const handleEdit = (c: Company) => {
    setEditing(c);
    setForm({ name: c.name, code: c.code || '', address: c.address || '' });
    setShowForm(true);
  };

  const handleDelete = async (c: Company) => {
    const empCount = employees.filter((e) => e.company_id === c.id).length;
    if (empCount > 0) {
      alert(`Não é possível excluir "${c.name}" pois há ${empCount} funcionário(s) vinculado(s). Mova ou remova os funcionários primeiro.`);
      return;
    }
    await supabase.from('companies').delete().eq('id', c.id);
    load();
  };

  const getEmployeeCount = (companyId: string) => employees.filter((e) => e.company_id === companyId).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Gestão de Empresas & Lojas</h1>
          <p className="text-slate-400 text-sm mt-1">Cadastre e gerencie filiais, lojas e unidades do grupo Órbita.</p>
        </div>
        <button
          onClick={() => { setEditing(null); setForm({ name: '', code: '', address: '' }); setShowForm(true); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all"
        >
          <Plus className="w-4 h-4" />
          Nova Empresa
        </button>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando empresas...</div>
      ) : companies.length === 0 ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
          <Building2 className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
          <p className="text-slate-400 text-sm">Nenhuma empresa cadastrada.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map((c) => (
            <div key={c.id} className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 hover:border-blue-500/30 transition-all shadow-xl group">
              <div className="flex items-start justify-between">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center shrink-0 border border-blue-400/30 shadow-md">
                  <Building2 className="w-6 h-6 text-white" />
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={() => handleEdit(c)} className="p-2 rounded-lg text-slate-400 hover:text-blue-400 hover:bg-[#121f3f] transition-all">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(c)} className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <h3 className="font-bold text-white text-base mt-3">{c.name}</h3>
              {c.code && <p className="text-xs text-blue-400 font-semibold mt-0.5">{c.code}</p>}
              {c.address && (
                <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  {c.address}
                </p>
              )}
              <div className="flex items-center gap-1.5 mt-3 pt-3 border-t border-[#172545] text-xs text-slate-400 font-medium">
                <Users className="w-3.5 h-3.5 text-blue-400" />
                {getEmployeeCount(c.id)} funcionário(s) vinculados
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">{editing ? 'Editar Empresa' : 'Cadastrar Empresa'}</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-[#142347] text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nome da Empresa / Loja</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: Loja Matriz ou Filial Centro"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Código Identificador</label>
                <input
                  type="text"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: LOJA-001"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Endereço Completo</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Rua, número, bairro, cidade"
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
                  {submitting ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Criar Empresa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

