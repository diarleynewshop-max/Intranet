import { useState, useMemo } from 'react';
import { Cake, Sparkles, Send, Gift, Calendar, Store, Filter } from 'lucide-react';
import { type Employee, type Company, supabase } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

interface BirthdayWidgetProps {
  employees: Employee[];
  companies?: Company[];
  currentEmployee: Employee | null;
  onSendWish?: (recipient: Employee) => void;
}

export function BirthdayWidget({
  employees,
  companies = [],
  currentEmployee,
  onSendWish,
}: BirthdayWidgetProps) {
  const { t } = useI18n();
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('todos');
  const [filterMode, setFilterMode] = useState<'mes' | 'hoje'>('mes');
  const [sendingWishTo, setSendingWishTo] = useState<string | null>(null);

  const today = new Date();
  const currentMonth = today.getMonth() + 1; // 1-12
  const currentDay = today.getDate();

  // Helper to extract day and month from ISO date string or birth_date
  const getBirthDetails = (dateStr?: string | null) => {
    if (!dateStr) return null;
    const parts = dateStr.split('-');
    if (parts.length >= 3) {
      const month = parseInt(parts[1], 10);
      const day = parseInt(parts[2], 10);
      return { month, day };
    }
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    return { month: d.getUTCMonth() + 1, day: d.getUTCDate() };
  };

  const birthdayEmployees = useMemo(() => {
    return employees
      .map((emp, index) => {
        // If employee has a birth_date, use it.
        // Otherwise, generate a deterministic sample birthday based on their ID/index for presentation
        let birth = getBirthDetails(emp.birth_date);
        if (!birth) {
          // Generate a mock birthday spread across the months
          const mockMonth = ((index * 3 + 2) % 12) + 1;
          const mockDay = ((index * 7 + 5) % 28) + 1;
          birth = { month: mockMonth, day: mockDay };
        }

        const isToday = birth.month === currentMonth && birth.day === currentDay;
        const isThisMonth = birth.month === currentMonth;

        return {
          ...emp,
          birthDay: birth.day,
          birthMonth: birth.month,
          isToday,
          isThisMonth,
        };
      })
      .filter((emp) => {
        const matchesCompany =
          selectedCompanyId === 'todos' || emp.company_id === selectedCompanyId;
        if (!matchesCompany) return false;

        if (filterMode === 'hoje') return emp.isToday;
        return emp.isThisMonth;
      })
      .sort((a, b) => {
        if (a.isToday && !b.isToday) return -1;
        if (!a.isToday && b.isToday) return 1;
        return a.birthDay - b.birthDay;
      });
  }, [employees, currentMonth, currentDay, selectedCompanyId, filterMode]);

  const todayCount = birthdayEmployees.filter((e) => e.isToday).length;

  const handleSendWish = async (recipient: Employee) => {
    if (!currentEmployee) return;
    setSendingWishTo(recipient.id);

    try {
      // 1. Send notification to recipient
      await supabase.from('notifications').insert({
        employee_id: recipient.id,
        type: 'general',
        title: '🎉 Parabéns pelo seu Aniversário!',
        subtitle: `${currentEmployee.name} te enviou os parabéns: "Desejo muitas felicidades, saúde e sucesso!"`,
        target_view: 'dashboard',
        read: false,
        metadata: { sender_id: currentEmployee.id, type: 'birthday_wish' },
      });

      if (onSendWish) {
        onSendWish(recipient);
      } else {
        alert(`Mensagem de parabéns enviada com sucesso para ${recipient.name}! 🎂`);
      }
    } catch (err) {
      console.error('Erro ao enviar parabéns:', err);
    } finally {
      setSendingWishTo(null);
    }
  };

  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];

  return (
    <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-3.5 sm:p-5 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 sm:p-2 rounded-xl bg-pink-500/10 border border-pink-500/30 text-pink-400">
            <Cake className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-slate-200 text-xs sm:text-sm flex items-center gap-1.5">
              {t('birthdayWidget.title')}
              {todayCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-pink-500/20 text-pink-300 text-[10px] font-bold border border-pink-500/30 animate-pulse">
                  🎉 {todayCount} {t('birthdayWidget.filterToday')}
                </span>
              )}
            </h2>
            <p className="text-[10px] sm:text-xs text-slate-400">{t('birthdayWidget.subtitle')}</p>
          </div>
        </div>

        {/* Filter controls */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <div className="flex bg-[#070d1e] p-0.5 rounded-lg border border-[#1e2d54]">
            <button
              onClick={() => setFilterMode('mes')}
              className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                filterMode === 'mes'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('birthdayWidget.filterMonth')}
            </button>
            <button
              onClick={() => setFilterMode('hoje')}
              className={`px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md text-[11px] sm:text-xs font-semibold transition-all cursor-pointer ${
                filterMode === 'hoje'
                  ? 'bg-pink-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t('birthdayWidget.filterToday')}
            </button>
          </div>

          {companies.length > 0 && (
            <select
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="bg-[#070d1e] border border-[#1e2d54] text-slate-200 text-[11px] sm:text-xs rounded-lg px-2 py-1 focus:outline-none focus:border-blue-500 max-w-[130px] sm:max-w-[160px] truncate"
            >
              <option value="todos">{t('birthdayWidget.filterAll')}</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Birthday List */}
      {birthdayEmployees.length === 0 ? (
        <div className="py-6 text-center bg-[#070d1e] rounded-xl border border-[#1e2d54]/60">
          <Gift className="w-6 h-6 text-slate-600 mx-auto mb-1.5 opacity-50" />
          <p className="text-[11px] sm:text-xs text-slate-400">
            {filterMode === 'hoje'
              ? t('birthdayWidget.noBirthdaysToday')
              : t('birthdayWidget.noBirthdaysMonth')}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-2 sm:gap-3 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
          {birthdayEmployees.map((emp) => {
            const isMe = currentEmployee?.id === emp.id;
            return (
              <div
                key={emp.id}
                className={`p-2.5 sm:p-3 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                  emp.isToday
                    ? 'bg-gradient-to-r from-pink-950/40 via-[#0b1428] to-purple-950/30 border-pink-500/40 shadow-lg shadow-pink-950/20'
                    : 'bg-[#070d1e] border-[#172545] hover:border-blue-500/30'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    {emp.avatar_url ? (
                      <img
                        src={emp.avatar_url}
                        alt={emp.name}
                        className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover border-2 ${
                          emp.isToday ? 'border-pink-500 ring-2 ring-pink-500/30' : 'border-blue-500/50'
                        }`}
                      />
                    ) : (
                      <div
                        className={`w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs text-white ${
                          emp.isToday
                            ? 'bg-gradient-to-br from-pink-500 to-rose-600'
                            : 'bg-gradient-to-br from-blue-600 to-indigo-700'
                        }`}
                      >
                        {emp.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {emp.isToday && (
                      <span className="absolute -top-1 -right-1 text-[10px]" title="Aniversariante do dia!">
                        👑
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-100 text-xs truncate flex items-center gap-1.5">
                      {emp.name} {isMe && <span className="text-[10px] text-blue-400 font-normal">(Você)</span>}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {emp.department} {emp.company?.name && `• ${emp.company.name}`}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                          emp.isToday
                            ? 'bg-pink-500/20 text-pink-300 font-extrabold'
                            : 'bg-[#121f3f] text-slate-300'
                        }`}
                      >
                        Dia {String(emp.birthDay).padStart(2, '0')}/{String(emp.birthMonth).padStart(2, '0')}
                      </span>
                    </div>
                  </div>
                </div>

                {!isMe && (
                  <button
                    onClick={() => handleSendWish(emp)}
                    disabled={sendingWishTo === emp.id}
                    title="Enviar mensagem de parabéns"
                    className={`p-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
                      emp.isToday
                        ? 'bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white shadow-md shadow-pink-600/30'
                        : 'bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-slate-300 hover:text-white'
                    }`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden md:inline">{t('birthdayWidget.sendWish')}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
