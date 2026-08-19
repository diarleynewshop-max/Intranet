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
          <h1 className="text-2xl font-bold text-slate-800">Planilhas</h1>
          <p className="text-slate-500 mt-1">Crie e edite planilhas colaborativas da empresa.</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20"
        >
          <Plus className="w-5 h-5" />
          Nova Planilha
        </button>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-400">Carregando...</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Table2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500">Nenhuma planilha criada ainda.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((s) => (
            <button
              key={s.id}
              onClick={() => setOpenSheet(s)}
              className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md hover:border-blue-300 transition-all text-left group"
            >
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
                  <Table2 className="w-5 h-5 text-emerald-600" />
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(s.id);
                  }}
                  className="opacity-0 group-hover:opacity-100 p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <h3 className="font-semibold text-slate-800 mt-3 truncate">{s.title}</h3>
              <p className="text-xs text-slate-400 mt-1">
                {s.data.length} linha(s) · {Object.keys(s.data[0] || {}).length} coluna(s)
              </p>
              <div className="flex items-center gap-1 text-sm text-blue-600 mt-3 font-medium">
                Abrir planilha <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          ))}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShowForm(false)}>
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xl font-bold text-slate-800">Nova Planilha</h2>
              <button onClick={() => setShowForm(false)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Título</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Nome da planilha"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Colunas (separadas por vírgula)</label>
                <input
                  type="text"
                  value={columns}
                  onChange={(e) => setColumns(e.target.value)}
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
                  placeholder="Nome, Cargo, Salário"
                />
                <p className="text-xs text-slate-400 mt-1">Ex: Nome, Cargo, Departamento, Salário</p>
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
                  {submitting ? 'Criando...' : 'Criar'}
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
          <button onClick={onBack} className="p-2 rounded-lg hover:bg-slate-100 transition-colors">
            <X className="w-5 h-5 text-slate-500" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-800">{sheet.title}</h1>
            <p className="text-xs text-slate-400">{data.length} linhas · {columns.length} colunas</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2 bg-slate-100 text-slate-700 rounded-xl font-medium hover:bg-slate-200 transition-colors text-xs"
          >
            Exportar CSV
          </button>
          <span className={`text-xs ${saved ? 'text-green-600' : 'text-amber-600'}`}>
            {saved ? '✓ Salvo' : 'Alterações não salvas'}
          </span>
          <button
            onClick={handleSave}
            disabled={saving || saved}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm"
          >
            {saving ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Check className="w-4 h-4" />}
            Salvar
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-3 py-2.5 text-left text-xs font-medium text-slate-400 w-10">#</th>
                {columns.map((col) => (
                  <th key={col} className="px-3 py-2.5 text-left border-l border-slate-200 first:border-l-0">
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
                        className="w-full px-2 py-1 rounded border border-blue-400 focus:outline-none text-sm font-medium text-slate-700"
                      />
                    ) : (
                      <button
                        onClick={() => {
                          setEditingHeader(col);
                          setHeaderValue(col);
                        }}
                        className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-blue-600 transition-colors"
                      >
                        {col}
                        <Pencil className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                      </button>
                    )}
                  </th>
                ))}
                <th className="px-3 py-2.5 w-10">
                  <button onClick={addColumn} className="text-slate-400 hover:text-blue-600 transition-colors" title="Adicionar coluna">
                    <Plus className="w-4 h-4" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, rowIdx) => (
                <tr key={rowIdx} className="border-b border-slate-100 hover:bg-slate-50/50 group">
                  <td className="px-3 py-1.5 text-xs text-slate-400">
                    <div className="flex items-center justify-between">
                      <span>{rowIdx + 1}</span>
                      <button
                        onClick={() => removeRow(rowIdx)}
                        className="opacity-0 group-hover:opacity-100 text-slate-300 hover:text-red-500 transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                  {columns.map((col) => (
                    <td key={col} className="border-l border-slate-100 first:border-l-0">
                      <input
                        type="text"
                        value={String(row[col] ?? '')}
                        onChange={(e) => updateCell(rowIdx, col, e.target.value)}
                        className="w-full px-3 py-2 bg-transparent focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-400 text-sm text-slate-700"
                      />
                    </td>
                  ))}
                  <td></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="p-3 border-t border-slate-200">
          <button
            onClick={addRow}
            className="flex items-center gap-2 px-3 py-1.5 text-sm text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />
            Adicionar linha
          </button>
        </div>
      </div>
    </div>
  );
}
