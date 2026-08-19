import { useEffect, useState, useCallback } from 'react';
import { Plus, Table2, Trash2, X, Pencil, Check, ChevronRight } from 'lucide-react';
import { supabase, type Spreadsheet, type SpreadsheetRow, type Employee } from '@/lib/supabase';

interface Props {
  currentEmployee: Employee | null;
}

export function Spreadsheets({ currentEmployee }: Props) {
  const [items, setItems] = useState<Spreadsheet[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [columns, setColumns] = useState('Coluna 1, Coluna 2, Coluna 3');
  const [submitting, setSubmitting] = useState(false);
  const [openSheet, setOpenSheet] = useState<Spreadsheet | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from('spreadsheets').select('*').order('created_at', { ascending: false });
    setItems((data || []) as Spreadsheet[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !columns.trim()) return;
    setSubmitting(true);
    const cols = columns.split(',').map((c) => c.trim()).filter(Boolean);
    const emptyRow: SpreadsheetRow = {};
    cols.forEach((c) => (emptyRow[c] = ''));
    await supabase.from('spreadsheets').insert({
      title: title.trim(),
      data: [emptyRow],
      created_by: currentEmployee?.id || null,
    });
    setTitle('');
    setColumns('Coluna 1, Coluna 2, Coluna 3');
    setShowForm(false);
    setSubmitting(false);
    load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('spreadsheets').delete().eq('id', id);
    if (openSheet?.id === id) setOpenSheet(null);
    load();
  };

  const updateSheet = async (sheet: Spreadsheet, data: SpreadsheetRow[]) => {
    await supabase.from('spreadsheets').update({ data }).eq('id', sheet.id);
    const updated = { ...sheet, data };
    setOpenSheet(updated);
    setItems((prev) => prev.map((s) => (s.id === sheet.id ? updated : s)));
  };

  if (openSheet) {
    return <SheetEditor sheet={openSheet} onBack={() => setOpenSheet(null)} onSave={updateSheet} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Planilhas Colaborativas</h1>
          <p className="text-slate-400 text-sm mt-1">Crie, edite e exporte tabelas de dados diretamente na plataforma Órbita.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium text-sm shadow-lg shadow-blue-600/30 transition-all"
        >
          <Plus className="w-4 h-4" />
          Nova Planilha
        </button>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">Carregando planilhas...</div>
      ) : items.length === 0 ? (
        <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
          <Table2 className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
          <p className="text-slate-400 text-sm">Nenhuma planilha criada ainda.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((s) => (
            <button
              key={s.id}
              onClick={() => setOpenSheet(s)}
              className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 hover:border-blue-500/40 hover:shadow-xl hover:shadow-blue-900/10 transition-all text-left group"
            >
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Table2 className="w-5 h-5" />
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(s.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-950/40 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <h3 className="font-bold text-white text-base mt-3 truncate">{s.title}</h3>
              <p className="text-xs text-slate-400 mt-1">
                {s.data.length} linha(s) · {Object.keys(s.data[0] || {}).length} coluna(s)
              </p>
              <div className="flex items-center gap-1 text-xs text-blue-400 mt-3 font-semibold group-hover:text-blue-300">
                Abrir planilha <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-white">Criar Nova Planilha</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-[#142347] text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Título da Planilha</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Ex: Controle de Estoque Loja 1"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Colunas (separadas por vírgula)</label>
                <input
                  type="text"
                  value={columns}
                  onChange={(e) => setColumns(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-slate-100 placeholder-slate-500 text-sm focus:outline-none focus:border-blue-500 transition-all"
                  placeholder="Produto, Quantidade, Valor, Status"
                />
                <p className="text-[11px] text-slate-400 mt-1">Ex: Nome, Cargo, Departamento, Salário</p>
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
                  {submitting ? 'Criando...' : 'Criar Planilha'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Sheet Editor ---

function SheetEditor({
  sheet,
  onBack,
  onSave,
}: {
  sheet: Spreadsheet;
  onBack: () => void;
  onSave: (sheet: Spreadsheet, data: SpreadsheetRow[]) => Promise<void>;
}) {
  const [data, setData] = useState<SpreadsheetRow[]>(sheet.data || []);
  const [editingHeader, setEditingHeader] = useState<string | null>(null);
  const [headerValue, setHeaderValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(true);

  const columns = data.length > 0 ? Object.keys(data[0]) : [];

  const updateCell = (rowIdx: number, col: string, value: string) => {
    const newData = [...data];
    newData[rowIdx] = { ...newData[rowIdx], [col]: value };
    setData(newData);
    setSaved(false);
  };

  const addRow = () => {
    const newRow: SpreadsheetRow = {};
    columns.forEach((c) => (newRow[c] = ''));
    setData([...data, newRow]);
    setSaved(false);
  };

  const removeRow = (idx: number) => {
    setData(data.filter((_, i) => i !== idx));
    setSaved(false);
  };

  const addColumn = () => {
    const colName = `Coluna ${columns.length + 1}`;
    const newData = data.map((row) => ({ ...row, [colName]: '' }));
    setData(newData);
    setSaved(false);
  };

  const renameColumn = (oldName: string, newName: string) => {
    if (!newName.trim() || oldName === newName) {
      setEditingHeader(null);
      return;
    }
    const newData = data.map((row) => {
      const { [oldName]: _, ...rest } = row;
      return { ...rest, [newName]: row[oldName] };
    });
    setData(newData);
    setEditingHeader(null);
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    await onSave(sheet, data);
    setSaving(false);
    setSaved(true);
  };

  const handleExportCSV = () => {
    if (data.length === 0) return;
    const headers = columns;
    const rows = data.map((row) =>
      headers
        .map((h) => {
          const val = String(row[h] ?? '').replace(/"/g, '""');
          return `"${val}"`;
        })
        .join(',')
    );

    const csvContent = [headers.map((h) => `"${h}"`).join(','), ...rows].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${sheet.title || 'planilha'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 rounded-xl bg-[#0b1428] border border-[#172545] text-slate-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white">{sheet.title}</h1>
            <p className="text-xs text-slate-400">{data.length} linhas · {columns.length} colunas</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#0b1428] border border-[#172545] text-slate-200 rounded-xl font-medium hover:bg-[#121f3f] transition-all text-xs"
          >
            Exportar CSV
          </button>
          <span className={`text-xs font-semibold ${saved ? 'text-emerald-400' : 'text-amber-400'}`}>
            {saved ? '✓ Salvo' : 'Alterações pendentes'}
          </span>
          <button
            onClick={handleSave}
            disabled={saving || saved}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-semibold shadow-md transition-all disabled:opacity-50 text-xs"
          >
            {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
            Salvar
          </button>
        </div>
      </div>

      <div className="bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#070d1e] border-b border-[#172545]">
                <th className="px-3 py-2.5 text-left text-xs font-semibold text-slate-500 w-10">#</th>
                {columns.map((col) => (
                  <th key={col} className="px-3 py-2.5 text-left border-l border-[#172545] first:border-l-0">
                    {editingHeader === col ? (
                      <input
                        type="text"
                        value={headerValue}
                        onChange={(e) => setHeaderValue(e.target.value)}
                        onBlur={() => renameColumn(col, headerValue)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') renameColumn(col, headerValue);
                          if (e.key === 'Escape') setEditingHeader(null);
                        }}
                        autoFocus
                        className="w-full px-2 py-1 rounded bg-[#0b1428] border border-blue-500 focus:outline-none text-xs font-bold text-white"
                      />
                    ) : (
                      <button
                        onClick={() => {
                          setEditingHeader(col);
                          setHeaderValue(col);
                        }}
                        className="flex items-center gap-1.5 text-xs font-bold text-slate-200 hover:text-blue-400 transition-colors"
                      >
                        {col}
                        <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-100 text-slate-400" />
                      </button>
                    )}
                  </th>
                ))}
                <th className="px-3 py-2.5 w-10">
                  <button onClick={addColumn} className="text-slate-400 hover:text-blue-400 transition-colors" title="Adicionar coluna">
                    <Plus className="w-4 h-4" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, rowIdx) => (
                <tr key={rowIdx} className="border-b border-[#172545]/60 hover:bg-[#070d1e]/50 group">
                  <td className="px-3 py-1.5 text-xs text-slate-500">
                    <div className="flex items-center justify-between">
                      <span>{rowIdx + 1}</span>
                      <button
                        onClick={() => removeRow(rowIdx)}
                        className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  {columns.map((col) => (
                    <td key={col} className="border-l border-[#172545]/60 first:border-l-0">
                      <input
                        type="text"
                        value={String(row[col] ?? '')}
                        onChange={(e) => updateCell(rowIdx, col, e.target.value)}
                        className="w-full px-3 py-2 bg-transparent focus:bg-[#070d1e] focus:outline-none focus:ring-1 focus:ring-blue-500 text-sm text-slate-100"
                      />
                    </td>
                  ))}
                  <td></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-3 border-t border-[#172545] bg-[#070d1e]">
          <button
            onClick={addRow}
            className="flex items-center gap-2 px-3 py-1.5 text-xs text-slate-300 hover:text-blue-400 hover:bg-[#121f3f] rounded-xl transition-colors font-medium"
          >
            <Plus className="w-4 h-4" />
            Adicionar linha
          </button>
        </div>
      </div>
    </div>
  );
}

