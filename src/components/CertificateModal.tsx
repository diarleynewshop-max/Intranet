import React, { useRef } from 'react';
import {
  X,
  Download,
  Award,
  ShieldCheck,
  CheckCircle2,
  Calendar,
  Clock,
  Printer,
  Sparkles,
} from 'lucide-react';
import type { Employee, RhTraining, RhTrainingEnrollment } from '@/lib/supabase';
import { OrbitaLogo } from './OrbitaLogo';

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  training: RhTraining;
  enrollment?: RhTrainingEnrollment | null;
  employee: Employee;
}

export function CertificateModal({
  isOpen,
  onClose,
  training,
  enrollment,
  employee,
}: CertificateModalProps) {
  const certificateRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const completionDate = enrollment?.completed_at
    ? new Date(enrollment.completed_at).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });

  const certCode =
    enrollment?.certificate_code ||
    `ORB-LMS-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto print:p-0 print:bg-white print:fixed print:inset-0">
      <div className="bg-[#070d1e] border border-[#1e2d54] rounded-3xl max-w-4xl w-full p-4 sm:p-8 shadow-2xl space-y-6 my-auto print:border-none print:shadow-none print:p-0 print:bg-white">
        {/* Actions Bar (Hidden when printing) */}
        <div className="flex items-center justify-between border-b border-[#172545] pb-4 print:hidden">
          <div className="flex items-center gap-2 text-emerald-400">
            <Sparkles className="w-5 h-5 animate-pulse" />
            <span className="text-sm font-bold text-white">Certificado Oficial de Conclusão</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Salvar PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Certificate Frame Document */}
        <div
          ref={certificateRef}
          className="relative bg-gradient-to-br from-[#0c162d] via-[#070d1e] to-[#0a1428] border-4 border-amber-500/40 rounded-3xl p-6 sm:p-12 text-center space-y-6 overflow-hidden shadow-2xl print:text-black print:bg-white print:border-8 print:border-amber-600 print:rounded-none print:min-h-screen print:flex print:flex-col print:justify-between"
        >
          {/* Decorative Corner Seals */}
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />

          {/* Header */}
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="flex items-center gap-3">
              <OrbitaLogo size="md" />
            </div>
            <span className="text-[11px] font-extrabold uppercase tracking-[0.3em] text-amber-400 print:text-amber-700">
              Universidade Corporativa Órbita
            </span>
            <h1 className="text-2xl sm:text-4xl font-serif font-bold text-white tracking-wide uppercase print:text-slate-900">
              Certificado de Conclusão
            </h1>
            <div className="w-24 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent mx-auto print:bg-amber-600" />
          </div>

          {/* Body Text */}
          <div className="space-y-4 max-w-2xl mx-auto py-2">
            <p className="text-xs sm:text-sm text-slate-300 print:text-slate-700 leading-relaxed font-sans">
              Certificamos com distinção e mérito corporativo que
            </p>

            <h2 className="text-xl sm:text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-white to-amber-300 print:text-slate-900 uppercase tracking-wide">
              {employee.name}
            </h2>

            <p className="text-xs sm:text-sm text-slate-300 print:text-slate-700 leading-relaxed font-sans">
              concluiu com êxito todos os módulos, aulas práticas e avaliação do treinamento corporativo:
            </p>

            <div className="p-4 rounded-2xl bg-[#070d1e]/80 border border-amber-500/30 print:bg-slate-50 print:border-slate-300">
              <h3 className="text-base sm:text-xl font-bold text-amber-300 print:text-amber-800">
                {training.title}
              </h3>
              <p className="text-xs text-slate-400 print:text-slate-600 mt-1">
                {training.description}
              </p>
            </div>
          </div>

          {/* Details & Signature Footer */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#172545] print:border-slate-300 items-end">
            <div className="text-center sm:text-left space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-400 print:text-slate-600 block">
                Carga Horária & Aproveitamento
              </span>
              <div className="flex items-center justify-center sm:justify-start gap-2 text-xs font-semibold text-slate-200 print:text-slate-800">
                <Clock className="w-3.5 h-3.5 text-blue-400" />
                <span>{training.duration_minutes} minutos</span>
                {enrollment?.score !== undefined && enrollment?.score !== null && (
                  <span className="text-emerald-400 print:text-emerald-700">• Nota: {enrollment.score}%</span>
                )}
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-1 text-[11px] text-slate-400 print:text-slate-600">
                <Calendar className="w-3 h-3" />
                <span>Concluído em: {completionDate}</span>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-amber-500/10 border-2 border-amber-400/40 flex items-center justify-center text-amber-400 print:border-amber-600 shadow-lg">
                <Award className="w-8 h-8" />
              </div>
              <span className="text-[9px] uppercase tracking-wider text-amber-400 font-bold mt-1">
                Conquista Validada
              </span>
            </div>

            <div className="text-center sm:text-right space-y-1">
              <div className="w-36 h-0.5 bg-slate-600 mx-auto sm:ml-auto mb-1 print:bg-slate-400" />
              <p className="text-xs font-bold text-white print:text-slate-900">Diretoria & RH</p>
              <p className="text-[10px] text-slate-400 print:text-slate-600">Órbita Intranet Corporativa</p>
              <div className="flex items-center justify-center sm:justify-end gap-1 text-[9px] font-mono text-slate-500 print:text-slate-600">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                <span>Código: {certCode}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
