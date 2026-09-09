import { useEffect, useMemo, useRef, useState } from 'react';
import { Briefcase, CalendarDays, FileText, Megaphone, Receipt, Search, Ticket, User, X } from 'lucide-react';
import type { View } from '@/App';
import { supabase, type Employee } from '@/lib/supabase';
import { canAccessView, type ViewAccessKey } from '@/lib/permissions';
import { useI18n } from '@/lib/i18n';

type SearchResult = {
  id: string;
  title: string;
  subtitle: string;
  view: View;
  targetId?: string;
  icon: typeof Search;
};

interface GlobalSearchProps {
  currentEmployee: Employee | null;
  employees: Employee[];
  onSelect: (view: View, targetId?: string) => void;
}

function normalizeSearch(value: string) {
  return value.trim().replace(/[,%]/g, ' ').replace(/\s+/g, ' ');
}

export function GlobalSearch({ currentEmployee, employees, onSelect }: GlobalSearchProps) {
  const { t } = useI18n();
  const [term, setTerm] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const localEmployeeResults = useMemo(() => {
    const query = normalizeSearch(term).toLowerCase();
    if (!query || query.length < 2 || !canAccessView(currentEmployee?.role, 'employees' as ViewAccessKey)) return [];

    return employees
      .filter((employee) => {
        return (
          employee.name.toLowerCase().includes(query) ||
          employee.email.toLowerCase().includes(query) ||
          (employee.position || '').toLowerCase().includes(query) ||
          (employee.department || '').toLowerCase().includes(query)
        );
      })
      .slice(0, 5)
      .map<SearchResult>((employee) => ({
        id: `employee-${employee.id}`,
        title: employee.name,
        subtitle: `${employee.email} - ${employee.position || employee.department || 'Colaborador'}`,
        view: 'employees',
        targetId: employee.id,
        icon: User,
      }));
  }, [currentEmployee?.role, employees, term]);

  useEffect(() => {
    const query = normalizeSearch(term);
    if (!currentEmployee || query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const handle = window.setTimeout(async () => {
      setLoading(true);
      const like = `%${query}%`;
      const next: SearchResult[] = [];

      const jobs: Array<PromiseLike<void> | Promise<void>> = [];

      if (canAccessView(currentEmployee.role, 'announcements' as ViewAccessKey)) {
        jobs.push(
          supabase
            .from('announcements')
            .select('id,title,content,created_at')
            .or(`title.ilike.${like},content.ilike.${like}`)
            .order('created_at', { ascending: false })
            .limit(5)
            .then(({ data }) => {
              (data || []).forEach((item: any) => {
                next.push({
                  id: `announcement-${item.id}`,
                  title: item.title,
                  subtitle: 'Comunicado & Mural',
                  view: 'announcements',
                  targetId: item.id,
                  icon: Megaphone,
                });
              });
            })
        );
      }

      if (canAccessView(currentEmployee.role, 'calendar' as ViewAccessKey)) {
        jobs.push(
          supabase
            .from('events')
            .select('id,title,location,start_time')
            .or(`title.ilike.${like},description.ilike.${like},location.ilike.${like}`)
            .order('start_time', { ascending: false })
            .limit(5)
            .then(({ data }) => {
              (data || []).forEach((item: any) => {
                next.push({
                  id: `event-${item.id}`,
                  title: item.title,
                  subtitle: `Agenda - ${item.location || new Date(item.start_time).toLocaleDateString('pt-BR')}`,
                  view: 'calendar',
                  targetId: item.id,
                  icon: CalendarDays,
                });
              });
            })
        );
      }

      if (canAccessView(currentEmployee.role, 'forms' as ViewAccessKey)) {
        jobs.push(
          supabase
            .from('forms')
            .select('id,title,description,created_at')
            .or(`title.ilike.${like},description.ilike.${like},file_name.ilike.${like}`)
            .order('created_at', { ascending: false })
            .limit(5)
            .then(({ data }) => {
              (data || []).forEach((item: any) => {
                next.push({
                  id: `form-${item.id}`,
                  title: item.title,
                  subtitle: item.description || 'Formulario & Arquivo',
                  view: 'forms',
                  targetId: item.id,
                  icon: FileText,
                });
              });
            })
        );
      }

      if (canAccessView(currentEmployee.role, 'payments' as ViewAccessKey)) {
        jobs.push(
          supabase
            .from('payment_requests')
            .select('id,title,description,status,total_amount,created_at')
            .or(`title.ilike.${like},description.ilike.${like},pix_key.ilike.${like},barcode.ilike.${like}`)
            .order('created_at', { ascending: false })
            .limit(5)
            .then(({ data }) => {
              (data || []).forEach((item: any) => {
                next.push({
                  id: `payment-${item.id}`,
                  title: item.title,
                  subtitle: `Financeiro - ${item.status} - ${Number(item.total_amount || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`,
                  view: 'payments',
                  targetId: item.id,
                  icon: Receipt,
                });
              });
            })
        );
      }

      if (canAccessView(currentEmployee.role, 'it' as ViewAccessKey)) {
        jobs.push(
          supabase
            .from('it_tickets')
            .select('id,title,description,status,ticket_number,created_at')
            .or(`title.ilike.${like},description.ilike.${like}`)
            .order('created_at', { ascending: false })
            .limit(5)
            .then(({ data }) => {
              (data || []).forEach((item: any) => {
                next.push({
                  id: `ticket-${item.id}`,
                  title: `#${item.ticket_number} - ${item.title}`,
                  subtitle: `TI - ${item.status}`,
                  view: 'it',
                  targetId: item.id,
                  icon: Ticket,
                });
              });
            })
        );
      }

      if (currentEmployee.role === 'admin') {
        jobs.push(
          supabase
            .from('account_requests')
            .select('id,full_name,email,status,company_name,requested_at')
            .or(`full_name.ilike.${like},email.ilike.${like},company_name.ilike.${like}`)
            .order('requested_at', { ascending: false })
            .limit(5)
            .then(({ data }) => {
              (data || []).forEach((item: any) => {
                next.push({
                  id: `account-${item.id}`,
                  title: item.full_name,
                  subtitle: `Cadastro ${item.status} - ${item.email}`,
                  view: 'employees',
                  targetId: item.id,
                  icon: Briefcase,
                });
              });
            })
        );
      }

      await Promise.allSettled(jobs);
      setResults([...localEmployeeResults, ...next].slice(0, 12));
      setLoading(false);
    }, 220);

    return () => window.clearTimeout(handle);
  }, [currentEmployee, localEmployeeResults, term]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) {
        setResults([]);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, []);

  const showResults = term.trim().length >= 2 && (results.length > 0 || loading);

  return (
    <div ref={boxRef} className="relative mb-3 sm:mb-5">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />
        <input
          type="text"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder={t('search.placeholder')}
          className="w-full h-9 sm:h-11 pl-9 sm:pl-10 pr-9 sm:pr-10 rounded-xl sm:rounded-2xl bg-[#0b1428] border border-[#172545] text-xs sm:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500"
        />
        {term && (
          <button
            type="button"
            onClick={() => {
              setTerm('');
              setResults([]);
            }}
            className="absolute right-2.5 sm:right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-white"
            title="Limpar busca"
          >
            <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        )}
      </div>

      {showResults && (
        <div className="absolute z-40 mt-2 w-full rounded-2xl bg-[#0b1428] border border-[#172545] shadow-2xl overflow-hidden">
          {loading && <p className="p-4 text-xs text-slate-500">{t('search.searching')}</p>}
          {!loading && results.length === 0 && <p className="p-4 text-xs text-slate-500">{t('search.noResults')} "{term}"</p>}
          {!loading &&
            results.map((result) => {
              const Icon = result.icon;
              return (
                <button
                  key={result.id}
                  type="button"
                  onClick={() => {
                    onSelect(result.view, result.targetId);
                    setTerm('');
                    setResults([]);
                  }}
                  className="w-full flex items-center gap-3 p-3 text-left hover:bg-[#121f3f] border-b border-[#172545] last:border-b-0"
                >
                  <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-700/40 text-blue-300 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{result.title}</p>
                    <p className="text-xs text-slate-400 truncate">{result.subtitle}</p>
                  </div>
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}
