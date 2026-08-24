import React, { useEffect, useMemo, useState } from 'react';
import { Award, Printer, ShieldCheck, Sparkles, X } from 'lucide-react';
import { supabase, type Company, type Employee, type EmployeeSignature, type RhTraining, type RhTrainingEnrollment } from '@/lib/supabase';
import { OrbitaLogo } from './OrbitaLogo';

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  training: RhTraining;
  enrollment?: RhTrainingEnrollment | null;
  employee: Employee;
}

interface CertificateMetadata {
  issuer: Company | null;
  courseOwner: Employee | null;
  participantSignature: string | null;
  courseOwnerSignature: string | null;
}

const emptyMetadata: CertificateMetadata = { issuer: null, courseOwner: null, participantSignature: null, courseOwnerSignature: null };

export function CertificateModal({ isOpen, onClose, training, enrollment, employee }: CertificateModalProps) {
  const [metadata, setMetadata] = useState<CertificateMetadata>(emptyMetadata);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;

    const loadCertificateMetadata = async () => {
      const participantSignatureRequest = supabase
        .from('employee_signatures')
        .select('signature_data')
        .eq('employee_id', employee.id)
        .maybeSingle();
      const issuerRequest = employee.company_id
        ? supabase
            .from('companies')
            .select('id, name, legal_name, cnpj, phone, email, address, code, logo_url, created_at')
            .eq('id', employee.company_id)
            .maybeSingle()
        : Promise.resolve({ data: employee.company || null });
      const ownerRequest = training.creator
        ? Promise.resolve({ data: training.creator })
        : training.created_by
          ? supabase.from('employees').select('*').eq('id', training.created_by).maybeSingle()
          : Promise.resolve({ data: null });

      const [participantSignatureResult, issuerResult, ownerResult] = await Promise.all([
        participantSignatureRequest,
        issuerRequest,
        ownerRequest,
      ]);
      const courseOwner = (ownerResult.data || null) as Employee | null;
      const ownerSignatureResult = courseOwner?.id
        ? await supabase.from('employee_signatures').select('signature_data').eq('employee_id', courseOwner.id).maybeSingle()
        : { data: null };

      if (!active) return;
      setMetadata({
        issuer: (issuerResult.data || null) as Company | null,
        courseOwner,
        participantSignature: (participantSignatureResult.data as EmployeeSignature | null)?.signature_data || null,
        courseOwnerSignature: (ownerSignatureResult.data as EmployeeSignature | null)?.signature_data || null,
      });
    };

    loadCertificateMetadata().catch((error) => {
      console.warn('Não foi possível carregar todos os dados do certificado:', error);
      if (active) setMetadata(emptyMetadata);
    });
    return () => { active = false; };
  }, [employee, isOpen, training]);

  const completionDate = (enrollment?.completed_at ? new Date(enrollment.completed_at) : new Date()).toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'long', year: 'numeric',
  });
  const certCode = enrollment?.certificate_code || `ORB-LMS-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  const programContent = useMemo(() => {
    const lessonTitles = (training.lessons || []).map((lesson) => lesson.title).filter(Boolean);
    return lessonTitles.length ? lessonTitles.join(' • ') : training.description;
  }, [training.description, training.lessons]);
  const issuerName = metadata.issuer?.legal_name || metadata.issuer?.name || employee.legal_company_name || 'Órbita Intranet';
  const issuerCnpj = metadata.issuer?.cnpj || employee.signup_company_cnpj;
  const issuerContact = [metadata.issuer?.phone, metadata.issuer?.email].filter(Boolean).join(' · ');
  const ownerName = metadata.courseOwner?.name || 'Responsável pelo curso';
  const ownerPosition = metadata.courseOwner?.position || 'Coordenação do treinamento';

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/85 p-3 backdrop-blur-md print:fixed print:inset-0 print:block print:bg-white print:p-0">
      <div className="my-auto w-full max-w-6xl space-y-5 rounded-3xl border border-[#1e2d54] bg-[#070d1e] p-4 shadow-2xl sm:p-7 print:max-w-none print:border-0 print:bg-white print:p-0">
        <div className="flex items-center justify-between border-b border-[#172545] pb-4 print:hidden">
          <div className="flex items-center gap-2 text-emerald-400"><Sparkles className="h-5 w-5" /><span className="text-sm font-bold text-white">Certificado oficial de conclusão</span></div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-blue-600/30 transition-all hover:from-blue-500 hover:to-indigo-500"><Printer className="h-4 w-4" />Imprimir / Salvar PDF</button>
            <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 transition-colors hover:bg-[#121f3f] hover:text-white"><X className="h-5 w-5" /></button>
          </div>
        </div>

        <article className="relative overflow-hidden rounded-md border-[7px] border-[#b78324] bg-[#fffdf7] p-5 text-[#102f5a] shadow-2xl sm:p-9 print:min-h-screen print:rounded-none print:border-[6px] print:shadow-none">
          <div className="pointer-events-none absolute inset-4 border border-[#163a69] print:inset-3" />
          <div className="pointer-events-none absolute left-0 top-0 h-40 w-10 bg-[#0b2852]" />
          <div className="pointer-events-none absolute bottom-0 right-0 h-40 w-10 bg-[#0b2852]" />
          <div className="relative z-10 mx-auto flex max-w-5xl flex-col gap-5 text-center">
            <header className="grid grid-cols-[1fr_auto_1fr] items-start gap-4 text-left">
              <div className="min-w-0 pt-1"><OrbitaLogo size="sm" showSubtitle={false} variant="dark" className="justify-start" /></div>
              <div className="hidden h-8 w-px bg-[#d6bc7c] sm:block" />
              <p className="pt-2 text-right text-[9px] font-extrabold uppercase tracking-[0.18em] text-slate-500 sm:text-[10px]">Universidade Corporativa</p>
            </header>

            <section className="space-y-2 pt-1"><p className="font-serif text-sm font-bold tracking-[0.32em] text-[#1c4679]">CERTIFICADO DE</p><h1 className="font-serif text-3xl font-bold tracking-wide text-[#0b2852] sm:text-5xl">CONCLUSÃO</h1><div className="mx-auto h-1 w-44 bg-gradient-to-r from-transparent via-[#c18b2d] to-transparent" /></section>
            <section className="mx-auto max-w-4xl space-y-3"><p className="text-sm text-slate-600">Certificamos que</p><h2 className="font-serif text-2xl font-bold italic text-[#0b2852] sm:text-4xl">{employee.name}</h2><div className="mx-auto h-px w-full max-w-2xl bg-slate-300" /><p className="text-sm leading-relaxed text-slate-600">concluiu com aproveitamento o treinamento corporativo</p><h3 className="text-lg font-extrabold text-[#0b2852] sm:text-2xl">{training.title}</h3></section>

            <section className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-3 text-left"><p className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.15em] text-slate-500">Conteúdo programático / ementa</p><p className="text-xs leading-relaxed text-slate-600">{programContent}</p></section>

            <section className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-[#f4f7fa] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <Detail label="Carga horária" value={`${training.duration_minutes} minutos`} />
              <Detail label="Aproveitamento" value={`${enrollment?.score ?? 100}%`} />
              <Detail label="Realização" value={completionDate} />
              <Detail label="Modalidade / local" value="Online · Órbita Intranet" />
            </section>

            <section className="grid grid-cols-1 items-end gap-5 pt-2 sm:grid-cols-3">
              <SignatureBlock signature={metadata.participantSignature} name={employee.name} label="Assinatura do participante" alt="Assinatura digital do participante" />
              <div className="flex flex-col items-center justify-end gap-1"><div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#c18b2d] bg-[#143762] text-[#f7d784]"><Award className="h-6 w-6" /></div><span className="text-[8px] font-extrabold uppercase tracking-[0.14em] text-slate-500">Certificado validado</span></div>
              <SignatureBlock signature={metadata.courseOwnerSignature} name={ownerName} label={`${ownerPosition} · Responsável pelo curso`} alt="Assinatura digital do responsável pelo curso" />
            </section>

            <footer className="grid grid-cols-1 items-end gap-3 border-t border-slate-200 pt-3 text-[9px] text-slate-500 sm:grid-cols-[1fr_auto] sm:text-left"><div><p className="font-bold text-[#173d6c]">{issuerName}</p><p>{issuerCnpj ? `CNPJ: ${issuerCnpj}` : 'CNPJ da instituição não cadastrado'}{issuerContact ? ` · ${issuerContact}` : ''}</p></div><div className="text-center sm:text-right"><p className="flex items-center justify-center gap-1 font-mono font-bold text-[#173d6c] sm:justify-end"><ShieldCheck className="h-3 w-3 text-emerald-600" /> Código: {certCode}</p><p>Autenticidade vinculada ao código único do certificado.</p></div></footer>
          </div>
        </article>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="px-3 py-2.5"><p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-slate-500">{label}</p><p className="mt-1 text-sm font-extrabold text-[#173d6c]">{value}</p></div>;
}

function SignatureBlock({ signature, name, label, alt }: { signature: string | null; name: string; label: string; alt: string }) {
  return <div className="min-h-20 text-center">{signature ? <img src={signature} alt={alt} className="mx-auto mb-1 h-11 max-w-[180px] object-contain" /> : <div className="mx-auto h-11 max-w-[180px]" />}<div className="mx-auto w-48 border-t border-[#173d6c] pt-1"><p className="text-[11px] font-bold">{name}</p><p className="text-[9px] text-slate-500">{label}</p></div></div>;
}
