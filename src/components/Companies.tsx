import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Building2,
  Trash2,
  X,
  MapPin,
  Pencil,
  Users,
  Upload,
  Camera,
  Image as ImageIcon,
  Phone,
  Mail,
  FileText,
  Search,
  CheckCircle2,
  Store,
  ExternalLink,
} from 'lucide-react';
import { supabase, type Company, type Employee } from '@/lib/supabase';

interface Props {
  employees: Employee[];
  onRefresh?: () => void;
}

const formatCNPJ = (val: string) => {
  const digits = val.replace(/\D/g, '').slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
};

const formatPhone = (val: string) => {
  const digits = val.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
};

export function Companies({ employees, onRefresh }: Props) {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [viewingCompanyEmployees, setViewingCompanyEmployees] = useState<Company | null>(null);

  // Form State
  const [form, setForm] = useState({
    name: '',
    legalName: '',
    cnpj: '',
    code: '',
    address: '',
    phone: '',
    email: '',
    logoUrl: '',
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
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

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onload = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleOpenCreateModal = () => {
    setEditing(null);
    setForm({
      name: '',
      legalName: '',
      cnpj: '',
      code: '',
      address: '',
      phone: '',
      email: '',
      logoUrl: '',
    });
    setLogoFile(null);
    setLogoPreview('');
    setShowForm(true);
  };

  const handleOpenEditModal = (c: Company) => {
    setEditing(c);
    setForm({
      name: c.name,
      legalName: c.legal_name || '',
      cnpj: c.cnpj || '',
      code: c.code || '',
      address: c.address || '',
      phone: c.phone || '',
      email: c.email || '',
      logoUrl: c.logo_url || '',
    });
    setLogoFile(null);
    setLogoPreview(c.logo_url || '');
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      alert('Informe o nome da empresa ou loja!');
      return;
    }
    setSubmitting(true);

    try {
      let finalLogoUrl = form.logoUrl.trim() || null;

      // Upload logo if new file was picked
      if (logoFile) {
        const fileExt = logoFile.name.split('.').pop();
        const fileName = `company-logos/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from('forms')
          .upload(fileName, logoFile, { upsert: true });

        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(fileName);
          finalLogoUrl = urlData.publicUrl;
        } else if (logoPreview) {
          finalLogoUrl = logoPreview;
        }
      } else if (logoPreview && !finalLogoUrl) {
        finalLogoUrl = logoPreview;
      }

      const payload = {
        name: form.name.trim(),
        legal_name: form.legalName.trim() || null,
        cnpj: form.cnpj.trim() || null,
        code: form.code.trim().toUpperCase() || null,
        address: form.address.trim() || null,
        phone: form.phone.trim() || null,
        email: form.email.trim() || null,
        logo_url: finalLogoUrl,
      };

      if (editing) {
        const { error } = await supabase.from('companies').update(payload).eq('id', editing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('companies').insert(payload);
        if (error) throw error;
      }

      setShowForm(false);
      await load();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert('Erro ao salvar empresa: ' + (err.message || err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (c: Company) => {
    const empCount = employees.filter((e) => e.company_id === c.id).length;
    if (empCount > 0) {
      alert(
        `Não é possível excluir "${c.name}" pois há ${empCount} funcionário(s) vinculado(s). Mova ou desvincule os colaboradores primeiro.`
      );
      return;
    }
    if (!confirm(`Tem certeza que deseja excluir a empresa "${c.name}"?`)) return;

    try {
      const { error } = await supabase.from('companies').delete().eq('id', c.id);
      if (error) throw error;
      await load();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert('Erro ao excluir empresa: ' + err.message);
    }
  };

  const getEmployeeCount = (companyId: string) => employees.filter((e) => e.company_id === companyId).length;

  const filteredCompanies = companies.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.legal_name && c.legal_name.toLowerCase().includes(q)) ||
      (c.code && c.code.toLowerCase().includes(q)) ||
      (c.cnpj && c.cnpj.includes(q)) ||
      (c.address && c.address.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Empresas & Lojas</h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
              Cadastre unidades, personalize logotipo de cada loja e controle a alocação de colaboradores.
            </p>
          </div>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-semibold text-sm shadow-lg shadow-blue-600/30 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova Empresa / Loja
        </button>
      </div>

      {/* KPI Banner & Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex items-center gap-3.5 shadow-xl">
          <div className="p-3 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-xl">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Total de Unidades</span>
            <p className="text-2xl font-bold text-white mt-0.5">{companies.length}</p>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex items-center gap-3.5 shadow-xl">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Colaboradores Alocados</span>
            <p className="text-2xl font-bold text-emerald-400 mt-0.5">
              {employees.filter((e) => e.company_id).length} / {employees.length}
            </p>
          </div>
        </div>

        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-4 flex items-center gap-3 shadow-xl">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, código, CNPJ..."
              className="w-full pl-10 pr-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
            />
          </div>
        </div>
      </div>

      {/* Grid of Companies */}
      {loading ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-16 text-center shadow-xl">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-400 text-sm font-medium">Carregando lista de empresas e lojas...</p>
        </div>
      ) : filteredCompanies.length === 0 ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-16 text-center shadow-xl">
          <Building2 className="w-16 h-16 text-slate-600 mx-auto mb-3 opacity-40" />
          <h3 className="text-lg font-bold text-white">Nenhuma empresa encontrada</h3>
          <p className="text-slate-400 text-xs mt-1 max-w-sm mx-auto">
            {search ? 'Tente ajustar os termos da busca.' : 'Clique no botão acima para cadastrar a primeira loja ou filial.'}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCompanies.map((c) => {
            const count = getEmployeeCount(c.id);

            return (
              <div
                key={c.id}
                className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 hover:border-blue-500/40 hover:shadow-2xl hover:shadow-blue-950/20 transition-all group flex flex-col justify-between"
              >
                <div>
                  {/* Top Header Card: Logo + Actions */}
                  <div className="flex items-start justify-between gap-3">
                    {/* Logo or Icon */}
                    <div className="w-16 h-16 rounded-2xl bg-[#070d1e] border border-[#1e2d54] p-1.5 flex items-center justify-center shrink-0 shadow-md group-hover:border-blue-500/40 transition-colors overflow-hidden">
                      {c.logo_url ? (
                        <img
                          src={c.logo_url}
                          alt={c.name}
                          className="w-full h-full object-contain rounded-xl"
                        />
                      ) : (
                        <div className="w-full h-full rounded-xl bg-gradient-to-br from-blue-600/30 to-indigo-700/30 flex flex-col items-center justify-center text-blue-400">
                          <Building2 className="w-6 h-6" />
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 opacity-90 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => handleOpenEditModal(c)}
                        title="Editar empresa e logo"
                        className="p-2 rounded-xl text-slate-400 hover:text-blue-400 hover:bg-[#121f3f] transition-all cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(c)}
                        title="Excluir empresa"
                        className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Metadata */}
                  <div className="mt-4 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-white text-base group-hover:text-blue-400 transition-colors">
                        {c.name}
                      </h3>
                      {c.code && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-blue-500/15 text-blue-300 border border-blue-500/30">
                          {c.code}
                        </span>
                      )}
                    </div>

                    {c.legal_name && (
                      <p className="text-xs text-slate-300 font-medium line-clamp-1" title={c.legal_name}>
                        {c.legal_name}
                      </p>
                    )}

                    {c.cnpj && (
                      <p className="text-[11px] text-slate-400 font-mono">
                        CNPJ: {c.cnpj}
                      </p>
                    )}

                    {c.address && (
                      <p className="text-xs text-slate-400 mt-2 flex items-start gap-1.5 line-clamp-2">
                        <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                        <span>{c.address}</span>
                      </p>
                    )}

                    {(c.phone || c.email) && (
                      <div className="pt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
                        {c.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-500" /> {c.phone}
                          </span>
                        )}
                        {c.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3 text-slate-500" /> {c.email}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Footer: Employee counter */}
                <div className="mt-4 pt-3 border-t border-[#172545] flex items-center justify-between">
                  <button
                    onClick={() => setViewingCompanyEmployees(c)}
                    className="flex items-center gap-1.5 text-xs text-slate-300 hover:text-blue-400 font-medium transition-colors cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-blue-400" />
                    <span>{count} colaborador(es)</span>
                    <ExternalLink className="w-3 h-3 ml-0.5 opacity-60" />
                  </button>

                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      c.logo_url ? 'bg-emerald-400 shadow-sm shadow-emerald-400/50' : 'bg-slate-600'
                    }`}
                    title={c.logo_url ? 'Logotipo cadastrado' : 'Sem logotipo'}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Cadastrar / Editar Empresa & Logo */}
      {showForm && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => !submitting && setShowForm(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-xl p-6 sm:p-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Store className="w-5 h-5 text-blue-400" />
                  {editing ? 'Editar Empresa & Logotipo' : 'Cadastrar Nova Empresa / Loja'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Preencha as informações institucionais e insira o logo oficial da unidade.
                </p>
              </div>
              <button
                onClick={() => !submitting && setShowForm(false)}
                className="p-1.5 rounded-xl hover:bg-[#142347] text-slate-400 hover:text-white transition-colors cursor-pointer"
                disabled={submitting}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Logo Upload Section */}
              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-3">
                <label className="block text-xs font-bold text-slate-200">
                  Logotipo da Empresa / Loja
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-blue-500/40 bg-[#0b1428] shrink-0 flex items-center justify-center p-1.5">
                    {logoPreview ? (
                      <img src={logoPreview} alt="Logo Preview" className="w-full h-full object-contain" />
                    ) : (
                      <Building2 className="w-8 h-8 text-slate-600" />
                    )}
                  </div>

                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold cursor-pointer transition-all shadow-md shadow-blue-600/30">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Carregar Logo</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleLogoFileChange}
                        />
                      </label>

                      {logoPreview && (
                        <button
                          type="button"
                          onClick={() => {
                            setLogoFile(null);
                            setLogoPreview('');
                            setForm({ ...form, logoUrl: '' });
                          }}
                          className="px-3 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/50 text-red-400 border border-red-800/40 text-xs font-semibold transition-all cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Formatos aceitos: PNG (com fundo transparente recomendado), SVG, JPG ou WebP.
                    </p>
                  </div>
                </div>
              </div>

              {/* Nome Fantasia & Código */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nome Fantasia / Identificação da Loja <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    autoFocus
                    className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="Ex: Órbita Matriz Barra ou Filial Centro"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Código / Sigla
                  </label>
                  <input
                    type="text"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm font-mono focus:outline-none focus:border-blue-500 transition-all uppercase"
                    placeholder="Ex: LOJA-001"
                  />
                </div>
              </div>

              {/* Razão Social & CNPJ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Razão Social Oficial (Contratual)
                  </label>
                  <input
                    type="text"
                    value={form.legalName}
                    onChange={(e) => setForm({ ...form, legalName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="Ex: Órbita Comércio e Varejo Ltda"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    CNPJ da Unidade
                  </label>
                  <input
                    type="text"
                    value={form.cnpj}
                    onChange={(e) => setForm({ ...form, cnpj: formatCNPJ(e.target.value) })}
                    maxLength={18}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm font-mono focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="00.000.000/0000-00"
                  />
                </div>
              </div>

              {/* Endereço Completo */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Endereço Completo & Localização
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Av. das Américas, 5000 - Barra da Tijuca, Rio de Janeiro - RJ"
                />
              </div>

              {/* Contato Telefone & E-mail */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Telefone de Contato da Loja
                  </label>
                  <input
                    type="text"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: formatPhone(e.target.value) })}
                    maxLength={15}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="(21) 99999-9999"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    E-mail Corporativo da Unidade
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                    placeholder="loja01@empresa.com"
                  />
                </div>
              </div>

              {/* Form Buttons */}
              <div className="flex gap-3 justify-end pt-3 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={submitting}
                  className="px-4 py-2.5 rounded-xl border border-[#1e2d54] text-slate-300 text-sm font-medium hover:bg-[#121f3f] transition-all cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold text-sm rounded-xl shadow-lg shadow-blue-600/30 transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {submitting ? 'Salvando...' : editing ? 'Salvar Alterações' : 'Cadastrar Loja'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Visualizar Colaboradores da Loja */}
      {viewingCompanyEmployees && (
        <div
          className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setViewingCompanyEmployees(null)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-xl p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#070d1e] border border-[#1e2d54] p-1 flex items-center justify-center">
                  {viewingCompanyEmployees.logo_url ? (
                    <img
                      src={viewingCompanyEmployees.logo_url}
                      alt={viewingCompanyEmployees.name}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  ) : (
                    <Building2 className="w-6 h-6 text-blue-400" />
                  )}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{viewingCompanyEmployees.name}</h3>
                  <p className="text-xs text-slate-400">
                    {getEmployeeCount(viewingCompanyEmployees.id)} colaboradores vinculados a esta unidade
                  </p>
                </div>
              </div>

              <button
                onClick={() => setViewingCompanyEmployees(null)}
                className="p-1.5 rounded-xl hover:bg-[#142347] text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {employees
                .filter((e) => e.company_id === viewingCompanyEmployees.id)
                .map((emp) => (
                  <div
                    key={emp.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54]"
                  >
                    <div className="flex items-center gap-3">
                      {emp.avatar_url ? (
                        <img
                          src={emp.avatar_url}
                          alt={emp.name}
                          className="w-9 h-9 rounded-full object-cover border border-blue-500/40"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-blue-600/30 border border-blue-500/40 flex items-center justify-center text-xs font-bold text-blue-300">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <h4 className="text-sm font-semibold text-white">{emp.name}</h4>
                        <p className="text-xs text-slate-400">
                          {emp.position || emp.department} • {emp.email}
                        </p>
                      </div>
                    </div>

                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                      {emp.role}
                    </span>
                  </div>
                ))}

              {getEmployeeCount(viewingCompanyEmployees.id) === 0 && (
                <div className="text-center py-8 text-slate-500 text-xs">
                  Nenhum colaborador vinculado a esta loja ainda.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
