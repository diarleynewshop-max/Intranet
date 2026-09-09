import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, FileText, Lock, Scale, Shield } from 'lucide-react';
import { supabase, type Employee, type PolicyDocument } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';
import { LanguageSelector } from './LanguageSelector';

interface Props {
  currentEmployee: Employee;
  onAccepted: () => void;
}

const icons = { terms_of_use: FileText, security_policy: Lock, privacy_policy: Shield };

export function PolicyAcceptanceGate({ currentEmployee, onAccepted }: Props) {
  const { t } = useI18n();
  const [documents, setDocuments] = useState<PolicyDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [accepted, setAccepted] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      const { data: policies, error: policyError } = await supabase
        .from('policy_documents')
        .select('*')
        .eq('active', true)
        .order('key');
      if (policyError) {
        if (active) {
          setError('As politicas obrigatorias ainda nao estao disponiveis. Contate o administrador.');
          setLoading(false);
        }
        return;
      }
      const current = (policies || []) as PolicyDocument[];
      const { data: oldAcceptances, error: acceptanceError } = await supabase
        .from('policy_acceptances')
        .select('policy_key, policy_version')
        .eq('employee_id', currentEmployee.id);
      if (acceptanceError) {
        if (active) {
          setError('Nao foi possivel validar seus aceites. Tente novamente.');
          setLoading(false);
        }
        return;
      }
      const done = new Set(
        (oldAcceptances || []).map(
          (item: { policy_key: string; policy_version: string }) => `${item.policy_key}:${item.policy_version}`
        )
      );
      if (!active) return;
      const pending = current.filter((item) => !done.has(`${item.key}:${item.version}`));
      if (current.length > 0 && pending.length === 0) {
        onAccepted();
        return;
      }
      setDocuments(pending);
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [currentEmployee.id, onAccepted]);

  const allChecked = useMemo(
    () => documents.length > 0 && documents.every((item) => accepted[item.key]),
    [accepted, documents]
  );

  const submit = async () => {
    if (!allChecked) return;
    setWorking(true);
    setError(null);
    const { error: insertError } = await supabase.from('policy_acceptances').insert(
      documents.map((item) => ({
        policy_key: item.key,
        policy_version: item.version,
        policy_content: item.content,
        employee_id: currentEmployee.id,
        acceptance_text: t('policyGate.agreeText'),
        client_metadata: { user_agent: navigator.userAgent, language: navigator.language },
      }))
    );
    setWorking(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    onAccepted();
  };

  return (
    <div className="min-h-screen bg-[#030712] p-4 text-slate-100 flex items-center justify-center">
      <div className="w-full max-w-3xl rounded-3xl border border-[#172545] bg-[#0b1428] shadow-2xl overflow-hidden">
        <header className="border-b border-[#172545] bg-[#070d1e] p-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-blue-500/30 bg-blue-500/10 p-3 text-blue-300">
                <Scale className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold">{t('policyGate.title')}</h1>
                <p className="mt-1 text-sm text-slate-400">
                  {t('policyGate.subtitle', { name: currentEmployee.name })}
                </p>
              </div>
            </div>
            <LanguageSelector variant="compact" direction="down" />
          </div>
        </header>

        <div className="space-y-4 p-6">
          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">{t('policyGate.loading')}</p>
          ) : error ? (
            <div className="rounded-xl border border-red-500/30 bg-red-950/30 p-4 text-sm text-red-200">
              {error}
              <button
                onClick={() => window.location.reload()}
                className="ml-3 font-bold underline cursor-pointer"
              >
                {t('policyGate.retry')}
              </button>
            </div>
          ) : (
            documents.map((doc) => {
              const Icon = (icons as any)[doc.key] || FileText;
              return (
                <article key={doc.key} className="rounded-2xl border border-[#1e2d54] bg-[#070d1e] p-4">
                  <div className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-bold text-white">{doc.title}</h2>
                        <span className="font-mono text-[11px] text-slate-500">v{doc.version}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-300">
                        {doc.content}
                      </p>
                      <label className="mt-4 flex cursor-pointer items-start gap-2 rounded-xl border border-[#1e2d54] p-3 text-sm text-slate-200">
                        <input
                          type="checkbox"
                          checked={Boolean(accepted[doc.key])}
                          onChange={(event) =>
                            setAccepted((old) => ({ ...old, [doc.key]: event.target.checked }))
                          }
                          className="mt-0.5 cursor-pointer"
                        />
                        <span>{t('policyGate.agreeText')}</span>
                      </label>
                    </div>
                  </div>
                </article>
              );
            })
          )}

          {!loading && !error && (
            <div className="flex justify-end border-t border-[#172545] pt-5">
              <button
                disabled={!allChecked || working}
                onClick={submit}
                className="flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50 transition-all cursor-pointer shadow-lg shadow-blue-600/30 active:scale-95"
              >
                <CheckCircle2 className="h-4 w-4" />
                {working ? t('policyGate.registering') : t('policyGate.confirmAndAccess')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
