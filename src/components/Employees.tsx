import { useState, useEffect } from 'react';
import {
  Plus,
  X,
  Mail,
  Trash2,
  Shield,
  Crown,
  User,
  ChevronDown,
  ChevronRight,
  Building2,
  Pencil,
  Upload,
  Camera,
  Image as ImageIcon,
  Check,
  Sparkles,
  Cake,
  Calendar,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type EmployeeRole,
  type Company,
  roleLabels,
  roleColors,
  roleOrder,
  roleHierarchy,
} from '@/lib/supabase';

interface Props {
  employees: Employee[];
  onRefresh: () => void;
}

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
];

export function Employees({ employees, onRefresh }: Props) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Form State
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'operador' as EmployeeRole,
    department: '',
    position: '',
    companyId: '',
    avatarUrl: '',
    birthDate: '',
    admissionDate: '',
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedCompanies, setExpandedCompanies] = useState<Set<string>>(new Set());

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('companies').select('*').order('name');
      if (data) setCompanies(data as Company[]);
    })();
  }, []);

  const openCreateModal = () => {
    setEditingEmployee(null);
    setForm({
      name: '',
      email: '',
      role: 'operador',
      department: '',
      position: '',
      companyId: companies[0]?.id || '',
      avatarUrl: '',
      birthDate: '',
      admissionDate: '',
    });
    setAvatarFile(null);
    setAvatarPreview('');
    setShowModal(true);
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setForm({
      name: emp.name,
      email: emp.email,
      role: emp.role,
      department: emp.department || '',
      position: emp.position || '',
      companyId: emp.company_id || '',
      avatarUrl: emp.avatar_url || '',
      birthDate: emp.birth_date || '',
      admissionDate: emp.admission_date || '',
    });
    setAvatarFile(null);
    setAvatarPreview(emp.avatar_url || '');
    setShowModal(true);
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    setSubmitting(true);

    try {
      let finalAvatarUrl = form.avatarUrl.trim() || null;

      // Upload avatar file if selected
      if (avatarFile) {
        const fileExt = avatarFile.name.split('.').pop();
        const fileName = `avatars/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from('forms')
          .upload(fileName, avatarFile, { upsert: true });

        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(fileName);
          finalAvatarUrl = urlData.publicUrl;
        } else if (avatarPreview) {
          finalAvatarUrl = avatarPreview;
        }
      }

      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        role: form.role,
        department: form.department.trim() || 'Geral',
        position: form.position.trim() || null,
        company_id: form.companyId || null,
        avatar_url: finalAvatarUrl,
        birth_date: form.birthDate || null,
        admission_date: form.admissionDate || null,
      };

      if (editingEmployee) {
        await supabase.from('employees').update(payload).eq('id', editingEmployee.id);
      } else {
        await supabase.from('employees').insert(payload);
      }

      setShowModal(false);
      onRefresh();
    } catch (err: any) {
      console.error('Erro ao salvar funcionário:', err);
      alert('Erro ao salvar colaborador: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja excluir este colaborador?')) return;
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

  // Sort employees within each company by hierarchy
  const sortByHierarchy = (emps: Employee[]) =>
    [...emps].sort(
      (a, b) => roleHierarchy[b.role] - roleHierarchy[a.role] || a.name.localeCompare(b.name)
    );

  const renderEmployeeCard = (emp: Employee, level: number = 0) => (
    <div
      key={emp.id}
      className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 hover:border-blue-500/40 hover:shadow-xl transition-all shadow-md group"
      style={{ marginLeft: `${level * 16}px` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          {/* Avatar */}
          <div className="relative shrink-0">
            {emp.avatar_url ? (
              <img
                src={emp.avatar_url}
                alt={emp.name}
                className="w-12 h-12 rounded-full object-cover border-2 border-blue-500/60 shadow-md"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-base border border-blue-400/30 shadow-md">
                {emp.name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <h3 className="font-bold text-white text-base truncate flex items-center gap-2">
              {emp.name}
            </h3>
            <p className="text-xs text-slate-400 truncate flex items-center gap-1 mt-0.5">
              <Mail className="w-3 h-3 text-slate-500" />
              {emp.email}
            </p>
            {emp.position && (
              <p className="text-xs text-blue-300/90 mt-0.5 font-semibold">{emp.position}</p>
            )}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span
                className={`text-[11px] px-2.5 py-0.5 rounded-full border flex items-center gap-1 font-semibold ${
                  roleColors[emp.role]
                }`}
              >
                {roleIcon(emp.role)}
                {roleLabels[emp.role]}
              </span>
              {emp.department && (
                <span className="text-[11px] text-slate-400 bg-[#070d1e] px-2 py-0.5 rounded-md border border-[#172545]">
                  {emp.department}
                </span>
              )}
              {emp.birth_date && (
                <span className="text-[11px] text-pink-400 bg-pink-950/40 px-2 py-0.5 rounded-md border border-pink-800/40 flex items-center gap-1">
                  <Cake className="w-3 h-3" />
                  {new Date(emp.birth_date + 'T00:00:00').toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                  })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={() => openEditModal(emp)}
            className="p-2 rounded-xl text-slate-400 hover:text-blue-400 hover:bg-[#121f3f] transition-all cursor-pointer"
            title="Editar Colaborador & Foto"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(emp.id)}
            className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all cursor-pointer"
            title="Excluir Colaborador"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Role and Company changer */}
      <div className="mt-3 pt-3 border-t border-[#172545] space-y-2">
        <div className="flex items-center gap-1 flex-wrap">
          {roleOrder.map((r) => (
            <button
              key={r}
              onClick={() => handleRoleChange(emp, r)}
              className={`text-[11px] px-2 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                emp.role === r
                  ? roleColors[r] + ' border shadow-xs'
                  : 'text-slate-400 hover:bg-[#121f3f]'
              }`}
            >
              {roleLabels[r]}
            </button>
          ))}
        </div>
        <select
          value={emp.company_id || ''}
          onChange={(e) => handleCompanyChange(emp, e.target.value)}
          className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-[#1e2d54] bg-[#070d1e] text-slate-200 focus:outline-none focus:border-blue-500"
        >
          <option value="">Sem empresa vinculada</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} {c.code ? `(${c.code})` : ''}
            </option>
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
          <p className="text-slate-400 text-sm mt-1">
            Gestão de colaboradores da Órbita organizada por empresas, cargos e datas de aniversário.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Novo Colaborador
        </button>
      </div>

      {/* Hierarchy legend */}
      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 shadow-xl">
        <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
          Níveis de Hierarquia (do maior para o menor)
        </h2>
        <div className="flex flex-wrap gap-2">
          {roleOrder.map((r, i) => (
            <div key={r} className="flex items-center gap-2">
              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold ${roleColors[r]}`}
              >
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
                className="w-full flex items-center justify-between p-4 hover:bg-[#121f3f] transition-colors cursor-pointer"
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
                {isExpanded ? (
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-slate-400" />
                )}
              </button>
              {isExpanded && (
                <div className="p-4 pt-0 space-y-3">
                  {emps.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">Nenhum funcionário nesta empresa.</p>
                  ) : (
                    emps.map((emp, idx) => {
                      const prevRole = idx > 0 ? emps[idx - 1].role : null;
                      const level =
                        prevRole && roleHierarchy[prevRole] > roleHierarchy[emp.role] ? 1 : 0;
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

      {/* Modal to Create / Edit Employee with Photo */}
      {showModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setShowModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-[#172545]">
              <h2 className="text-xl font-bold text-white">
                {editingEmployee ? 'Editar Colaborador & Foto' : 'Cadastrar Colaborador'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 rounded-xl hover:bg-[#142347] text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Photo Uploader */}
              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Foto de Perfil / Avatar
                </label>

                <div className="flex items-center gap-4">
                  <div className="relative">
                    {avatarPreview ? (
                      <img
                        src={avatarPreview}
                        alt="Avatar Preview"
                        className="w-16 h-16 rounded-full object-cover border-2 border-blue-500 shadow-md"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white font-bold text-xl border border-blue-400/30">
                        {form.name ? form.name.charAt(0).toUpperCase() : <Camera className="w-6 h-6" />}
                      </div>
                    )}

                    <label className="absolute bottom-0 right-0 p-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full cursor-pointer shadow-lg transition-all">
                      <Upload className="w-3.5 h-3.5" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarFileChange}
                      />
                    </label>
                  </div>

                  <div className="flex-1 space-y-2">
                    <label className="flex items-center gap-2 px-3 py-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] rounded-xl text-xs text-slate-200 cursor-pointer transition-all">
                      <Upload className="w-4 h-4 text-blue-400" />
                      <span>{avatarFile ? avatarFile.name : 'Escolher foto do computador'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarFileChange}
                      />
                    </label>

                    {avatarPreview && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarFile(null);
                          setAvatarPreview('');
                          setForm({ ...form, avatarUrl: '' });
                        }}
                        className="text-[11px] text-red-400 hover:text-red-300 font-semibold"
                      >
                        Remover Foto
                      </button>
                    )}
                  </div>
                </div>

                {/* Preset Avatars */}
                <div>
                  <span className="text-[10px] text-slate-500 font-semibold uppercase block mb-1.5">
                    Ou escolha uma foto pré-definida:
                  </span>
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {PRESET_AVATARS.map((url, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setAvatarFile(null);
                          setAvatarPreview(url);
                          setForm({ ...form, avatarUrl: url });
                        }}
                        className={`w-9 h-9 rounded-full overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                          avatarPreview === url ? 'border-blue-500 scale-110' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={url} alt={`Avatar ${idx}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Nome Completo <span className="text-red-400">*</span>
                </label>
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
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  E-mail Corporativo <span className="text-red-400">*</span>
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="email@empresa.com"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Data de Nascimento
                  </label>
                  <input
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Data de Admissão
                  </label>
                  <input
                    type="date"
                    value={form.admissionDate}
                    onChange={(e) => setForm({ ...form, admissionDate: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-xs focus:outline-none focus:border-blue-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Empresa / Loja
                </label>
                <select
                  value={form.companyId}
                  onChange={(e) => setForm({ ...form, companyId: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                >
                  <option value="">Sem empresa vinculada</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nível / Perfil
                  </label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as EmployeeRole })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  >
                    {roleOrder.map((r) => (
                      <option key={r} value={r}>
                        {roleLabels[r]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Departamento
                  </label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="Ex: Vendas, TI, Logística"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Cargo Específico
                </label>
                <input
                  type="text"
                  value={form.position}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: Gerente Geral / Operador de Caixa"
                />
              </div>

              <div className="flex gap-3 justify-end pt-3 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 text-sm font-medium hover:bg-[#121f3f] transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-medium text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    'Salvando...'
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      {editingEmployee ? 'Salvar Alterações' : 'Adicionar Colaborador'}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
