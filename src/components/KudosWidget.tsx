import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  Sparkles,
  Heart,
  Send,
  Plus,
  Flame,
  Zap,
  Target,
  X,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type CorporateKudos,
} from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

interface KudosWidgetProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

const coreValueMeta: Record<CorporateKudos['core_value'], { icon: any; color: string }> = {
  inovacao: { icon: Sparkles, color: 'from-purple-500 to-indigo-500 text-purple-300' },
  uniao: { icon: Heart, color: 'from-pink-500 to-rose-500 text-pink-300' },
  foco_cliente: { icon: Target, color: 'from-blue-500 to-cyan-500 text-blue-300' },
  agilidade: { icon: Zap, color: 'from-amber-500 to-yellow-500 text-amber-300' },
  excelencia: { icon: Award, color: 'from-emerald-500 to-teal-500 text-emerald-300' },
  resiliencia: { icon: Flame, color: 'from-orange-500 to-red-500 text-orange-300' },
};

export function KudosWidget({ currentEmployee, employees }: KudosWidgetProps) {
  const { t } = useI18n();
  const [kudos, setKudos] = useState<CorporateKudos[]>([]);
  const [showSendModal, setShowSendModal] = useState(false);
  const [receiverId, setReceiverId] = useState('');
  const [coreValue, setCoreValue] = useState<CorporateKudos['core_value']>('inovacao');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadKudos = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('corporate_kudos')
        .select('*, sender:employees!sender_id(*), receiver:employees!receiver_id(*)')
        .order('created_at', { ascending: false })
        .limit(20);

      if (data && data.length > 0) {
        setKudos(data as CorporateKudos[]);
      } else {
        // Sample kudos fallback
        setKudos([
          {
            id: 'sample-k1',
            sender_id: 'sample-1',
            receiver_id: 'sample-2',
            core_value: 'uniao',
            message: 'Obrigado pelo suporte incrível no fechamento do mês!',
            created_at: new Date().toISOString(),
            sender: { name: 'Mariana Lima', department: 'Financeiro' } as any,
            receiver: { name: 'Carlos Eduardo', department: 'Tecnologia' } as any,
          },
          {
            id: 'sample-k2',
            sender_id: 'sample-2',
            receiver_id: 'sample-3',
            core_value: 'inovacao',
            message: 'Excelente ideia na otimização do fluxo de atendimento!',
            created_at: new Date().toISOString(),
            sender: { name: 'Carlos Eduardo', department: 'Tecnologia' } as any,
            receiver: { name: 'Ana Beatriz', department: 'RH' } as any,
          },
        ]);
      }
    } catch (err) {
      console.error('Erro ao carregar kudos:', err);
    }
  }, []);

  useEffect(() => {
    loadKudos();
  }, [loadKudos]);

  const handleSendKudos = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !receiverId || !message.trim()) return;

    setSubmitting(true);
    try {
      const { data, error } = await supabase
        .from('corporate_kudos')
        .insert({
          sender_id: currentEmployee.id,
          receiver_id: receiverId,
          core_value: coreValue,
          message: message.trim(),
        })
        .select('*, sender:employees!sender_id(*), receiver:employees!receiver_id(*)')
        .single();

      if (error) throw error;

      // Notify receiver
      await supabase.from('notifications').insert({
        employee_id: receiverId,
        type: 'general',
        title: `🏆 Você recebeu um Kudos de ${currentEmployee.name}!`,
        subtitle: `"${message.slice(0, 80)}..."`,
        target_view: 'announcements',
        read: false,
      });

      setKudos((prev) => [data as CorporateKudos, ...prev]);
      setShowSendModal(false);
      setMessage('');
      setReceiverId('');
      alert(t('announcements.kudos.successAlert'));
    } catch (err: any) {
      alert('Erro ao enviar reconhecimento: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-purple-500/10 rounded-xl text-purple-400 border border-purple-500/20">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">{t('announcements.kudos.title')}</h3>
            <p className="text-[11px] text-slate-400">{t('announcements.kudos.subtitle')}</p>
          </div>
        </div>

        <button
          onClick={() => setShowSendModal(true)}
          className="px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-purple-600/20 transition-all flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {t('announcements.kudos.btnRecognize')}
        </button>
      </div>

      {/* Kudos Feed */}
      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
        {kudos.map((k) => {
          const valMeta = coreValueMeta[k.core_value] || coreValueMeta.inovacao;
          const Icon = valMeta.icon;
          return (
            <div
              key={k.id}
              className="bg-[#070d1e] border border-[#1e2d54] rounded-xl p-3.5 space-y-2 hover:border-purple-500/30 transition-all"
            >
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-200">{k.sender?.name || 'Colega'}</span>
                  <span className="text-slate-500">{t('announcements.kudos.recognizedBy')}</span>
                  <span className="font-bold text-purple-300">{k.receiver?.name || 'Colega'}</span>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gradient-to-r ${valMeta.color} text-white flex items-center gap-1`}>
                  <Icon className="w-3 h-3" />
                  {t(`announcements.kudos.values.${k.core_value}`)}
                </span>
              </div>
              <p className="text-xs text-slate-300 italic">"{k.message}"</p>
            </div>
          );
        })}
      </div>

      {/* Modal Send Kudos */}
      {showSendModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-6 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">{t('announcements.kudos.sendTitle')}</h3>
                  <p className="text-xs text-slate-400">{t('announcements.kudos.subtitle')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowSendModal(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendKudos} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('announcements.kudos.selectReceiver')}
                </label>
                <select
                  required
                  value={receiverId}
                  onChange={(e) => setReceiverId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500 cursor-pointer"
                >
                  <option value="">{t('announcements.kudos.selectReceiver')}</option>
                  {employees
                    .filter((e) => e.id !== currentEmployee?.id)
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} — {emp.department}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('announcements.kudos.selectValue')}
                </label>
                <select
                  value={coreValue}
                  onChange={(e) => setCoreValue(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500 cursor-pointer"
                >
                  <option value="inovacao">💡 {t('announcements.kudos.values.inovacao')}</option>
                  <option value="uniao">❤️ {t('announcements.kudos.values.uniao')}</option>
                  <option value="foco_cliente">🎯 {t('announcements.kudos.values.foco_cliente')}</option>
                  <option value="agilidade">⚡ {t('announcements.kudos.values.agilidade')}</option>
                  <option value="excelencia">🏆 {t('announcements.kudos.values.excelencia')}</option>
                  <option value="resiliencia">🔥 {t('announcements.kudos.values.resiliencia')}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  {t('announcements.kudos.messageLabel')}
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder={t('announcements.kudos.messagePlaceholder')}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowSendModal(false)}
                  className="px-4 py-2 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 text-xs font-medium rounded-xl cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-purple-600/30 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting ? t('announcements.kudos.sending') : t('announcements.kudos.btnSend')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
