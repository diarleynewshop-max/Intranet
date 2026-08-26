import { useState, useEffect, useCallback } from 'react';
import { PenLine, Trash2, Image as ImageIcon } from 'lucide-react';
import { supabase, type Employee, type EmployeeSignature } from '@/lib/supabase';
import { SignaturePad } from '@/components/SignaturePad';

interface Props {
  currentEmployee: Employee | null;
}

export function SignatureManager({ currentEmployee }: Props) {
  const [signature, setSignature] = useState<EmployeeSignature | null>(null);
  const [loading, setLoading] = useState(true);
  const [showPad, setShowPad] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);
    const { data } = await supabase
      .from('employee_signatures')
      .select('*')
      .eq('employee_id', currentEmployee.id)
      .maybeSingle();
    setSignature((data || null) as EmployeeSignature | null);
    setLoading(false);
  }, [currentEmployee]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (dataUrl: string) => {
    if (!currentEmployee) return;
    setSaving(true);
    if (signature) {
      await supabase
        .from('employee_signatures')
        .update({ signature_data: dataUrl, updated_at: new Date().toISOString() })
        .eq('id', signature.id);
    } else {
      await supabase.from('employee_signatures').insert({
        employee_id: currentEmployee.id,
        signature_data: dataUrl,
      });
    }
    setSaving(false);
    setShowPad(false);
    load();
  };

  const handleDelete = async () => {
    if (!signature) return;
    await supabase.from('employee_signatures').delete().eq('id', signature.id);
    load();
  };

  if (loading) {
    return <div className="text-center py-8 text-slate-500 text-sm">Carregando assinatura...</div>;
  }

  return (
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
          <PenLine className="w-5 h-5" />
        </div>
        <div>
          <h3 className="font-bold text-white text-base">Minha Assinatura Digital</h3>
          <p className="text-xs text-slate-400">Assine documentos em PDF diretamente no sistema Órbita</p>
        </div>
      </div>

      {signature && !showPad ? (
        <div className="space-y-3">
          <div className="border border-[#1e2d54] rounded-xl p-3 bg-white flex items-center justify-center min-h-[120px]">
            <img src={signature.signature_data} alt="Assinatura" className="max-h-24 max-w-full" />
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setShowPad(true)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-[#1e2d54] text-slate-200 text-sm font-medium hover:bg-[#121f3f] transition-colors"
            >
              <PenLine className="w-4 h-4" />
              Refazer
            </button>
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-red-900/50 bg-red-950/30 text-red-400 text-sm font-medium hover:bg-red-900/50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Excluir
            </button>
          </div>
        </div>
      ) : showPad ? (
        <SignaturePad
          onSave={handleSave}
          onCancel={() => setShowPad(false)}
          initialData={signature?.signature_data}
          initialName={currentEmployee?.name}
        />
      ) : (
        <div className="space-y-3">
          <div className="border-2 border-dashed border-[#1e2d54] rounded-xl p-6 text-center bg-[#070d1e]">
            <ImageIcon className="w-8 h-8 text-slate-500 mx-auto mb-2" />
            <p className="text-xs text-slate-400">Você ainda não tem uma assinatura digital salva</p>
          </div>
          <button
            onClick={() => setShowPad(true)}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold transition-all shadow-md"
          >
            <PenLine className="w-4 h-4" />
            Desenhar Minha Assinatura
          </button>
        </div>
      )}

      {saving && <p className="text-xs text-blue-400 mt-2 text-center">Salvando assinatura...</p>}
    </div>
  );
}

