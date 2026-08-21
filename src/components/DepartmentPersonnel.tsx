import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Clock,
  CalendarCheck,
  FileCheck2,
  AlertTriangle,
  Upload,
  CheckCircle2,
  XCircle,
  MapPin,
  Camera,
  History,
  FileText,
  UserCheck,
  TrendingUp,
  Plus,
  X,
  Search,
  Filter,
  Palmtree,
  Receipt,
  Shield,
  Download,
  Eye,
  PenLine,
  Check,
  Calendar as CalendarIcon,
  Sparkles,
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type TimeRecord,
  type MedicalCertificate,
  type TimeAdjustment,
  type DpVacationRequest,
  type DpPayslip,
  type DpEpiAssignment,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { SignaturePad } from '@/components/SignaturePad';

interface DepartmentPersonnelProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type DPTab = 'bater_ponto' | 'espelho' | 'ferias' | 'holerites' | 'epis' | 'atestados' | 'ajustes';

export function DepartmentPersonnel({
  currentEmployee,
  employees,
}: DepartmentPersonnelProps) {
  const [activeTab, setActiveTab] = useState<DPTab>('bater_ponto');
  const [currentTime, setCurrentTime] = useState(new Date());
  const [loading, setLoading] = useState(true);

  // Time Records State
  const [todayRecord, setTodayRecord] = useState<TimeRecord | null>(null);
  const [monthlyRecords, setMonthlyRecords] = useState<TimeRecord[]>([]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [punching, setPunching] = useState(false);
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Medical Certificates State
  const [certificates, setCertificates] = useState<MedicalCertificate[]>([]);
  const [showNewCertModal, setShowNewCertModal] = useState(false);
  const [certStartDate, setCertStartDate] = useState('');
  const [certDays, setCertDays] = useState(1);
  const [certCid, setCertCid] = useState('');
  const [certDoctor, setCertDoctor] = useState('');
  const [certCrm, setCertCrm] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certNotes, setCertNotes] = useState('');
  const [submittingCert, setSubmittingCert] = useState(false);

  // Adjustments State
  const [adjustments, setAdjustments] = useState<TimeAdjustment[]>([]);
  const [showNewAdjModal, setShowNewAdjModal] = useState(false);
  const [adjDate, setAdjDate] = useState('');
  const [adjTimeType, setAdjTimeType] = useState<TimeAdjustment['time_type']>('clock_in_1');
  const [adjType, setAdjType] = useState<TimeAdjustment['adjustment_type']>('esquecimento');
  const [adjRequestedTime, setAdjRequestedTime] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [submittingAdj, setSubmittingAdj] = useState(false);

  // 1. Férias State
  const [vacations, setVacations] = useState<DpVacationRequest[]>([]);
  const [showVacationModal, setShowVacationModal] = useState(false);
  const [vacStart, setVacStart] = useState('');
  const [vacEnd, setVacEnd] = useState('');
  const [vacDays, setVacDays] = useState(30);
  const [vacPeriodType, setVacPeriodType] = useState<DpVacationRequest['period_type']>('integral');
  const [vacSellDays, setVacSellDays] = useState(false);
  const [vacAdvance13th, setVacAdvance13th] = useState(false);
  const [vacReason, setVacReason] = useState('');
  const [submittingVac, setSubmittingVac] = useState(false);

  // 2. Holerites State
  const [payslips, setPayslips] = useState<DpPayslip[]>([]);
  const [showUploadPayslipModal, setShowUploadPayslipModal] = useState(false);
  const [payEmpId, setPayEmpId] = useState('');
  const [payMonth, setPayMonth] = useState(new Date().toISOString().slice(0, 7));
  const [payType, setPayType] = useState<DpPayslip['payslip_type']>('mensal');
  const [payAmount, setPayAmount] = useState('');
  const [payFile, setPayFile] = useState<File | null>(null);
  const [uploadingPay, setUploadingPay] = useState(false);

  // 3. EPIs State
  const [epis, setEpis] = useState<DpEpiAssignment[]>([]);
  const [showNewEpiModal, setShowNewEpiModal] = useState(false);
  const [epiEmpId, setEpiEmpId] = useState('');
  const [epiItem, setEpiItem] = useState('');
  const [epiCa, setEpiCa] = useState('');
  const [epiQty, setEpiQty] = useState(1);
  const [epiNotes, setEpiNotes] = useState('');
  const [savingEpi, setSavingEpi] = useState(false);
  const [signingEpi, setSigningEpi] = useState<DpEpiAssignment | null>(null);

  const canManageDP = hasPermission(currentEmployee?.role, 'manage_dp');

  // Real-time clock updater
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Geolocation
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGeoCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        (err) => console.log('Geolocalização não concedida:', err.message)
      );
    }
  }, []);

  const todayStr = new Date().toISOString().split('T')[0];

  // Load Data
  const loadData = useCallback(async () => {
    if (!currentEmployee) return;
    setLoading(true);

    try {
      // 1. Load today's time record
      const { data: tData } = await supabase
        .from('time_records')
        .select('*')
        .eq('employee_id', currentEmployee.id)
        .eq('record_date', todayStr)
        .maybeSingle();

      setTodayRecord(tData as TimeRecord | null);

      // 2. Load month's records
      const startOfMonth = `${selectedMonth}-01`;
      const endOfMonth = `${selectedMonth}-31`;

      let query = supabase
        .from('time_records')
        .select('*, employee:employees(*)')
        .gte('record_date', startOfMonth)
        .lte('record_date', endOfMonth)
        .order('record_date', { ascending: false });

      if (!canManageDP) {
        query = query.eq('employee_id', currentEmployee.id);
      }

      const { data: mData } = await query;
      if (mData) setMonthlyRecords(mData as TimeRecord[]);

      // 3. Load Medical Certificates
      let certQuery = supabase
        .from('medical_certificates')
        .select('*, employee:employees(*), reviewer:employees(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP) {
        certQuery = certQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: cData } = await certQuery;
      if (cData) setCertificates(cData as MedicalCertificate[]);

      // 4. Load Time Adjustments
      let adjQuery = supabase
        .from('time_adjustments')
        .select('*, employee:employees(*), reviewer:employees(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP) {
        adjQuery = adjQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: aData } = await adjQuery;
      if (aData) setAdjustments(aData as TimeAdjustment[]);

      // 5. Load Férias
      let vacQuery = supabase
        .from('dp_vacation_requests')
        .select('*, employee:employees(*), approver:employees!approved_by(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP) {
        vacQuery = vacQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: vData } = await vacQuery;
      if (vData) setVacations(vData as DpVacationRequest[]);

      // 6. Load Holerites
      let payQuery = supabase
        .from('dp_payslips')
        .select('*, employee:employees(*)')
        .order('reference_month', { ascending: false });

      if (!canManageDP) {
        payQuery = payQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: pData } = await payQuery;
      if (pData) setPayslips(pData as DpPayslip[]);

      // 7. Load EPIs
      let epiQuery = supabase
        .from('dp_epi_assignments')
        .select('*, employee:employees(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP) {
        epiQuery = epiQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: eData } = await epiQuery;
      if (eData) setEpis(eData as DpEpiAssignment[]);
    } catch (err) {
      console.error('Erro ao carregar dados de DP:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, todayStr, selectedMonth, canManageDP]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Helper calculation
  const calculateTotalMinutes = (
    in1?: string | null,
    out1?: string | null,
    in2?: string | null,
    out2?: string | null
  ) => {
    let total = 0;
    if (in1 && out1) {
      total += Math.max(0, Math.floor((new Date(out1).getTime() - new Date(in1).getTime()) / 60000));
    }
    if (in2 && out2) {
      total += Math.max(0, Math.floor((new Date(out2).getTime() - new Date(in2).getTime()) / 60000));
    }
    return total;
  };

  // Punch Clock
  const handlePunchClock = async (type: 'clock_in_1' | 'clock_out_1' | 'clock_in_2' | 'clock_out_2') => {
    if (!currentEmployee) return;
    setPunching(true);

    try {
      const nowIso = new Date().toISOString();

      if (!todayRecord) {
        const { error } = await supabase.from('time_records').insert({
          employee_id: currentEmployee.id,
          record_date: todayStr,
          [type]: nowIso,
          location_lat: geoCoords?.lat || null,
          location_lng: geoCoords?.lng || null,
          total_minutes: 0,
          status: 'normal',
        });
        if (error) throw error;
      } else {
        const updatedRecord = { ...todayRecord, [type]: nowIso };
        const total = calculateTotalMinutes(
          updatedRecord.clock_in_1,
          updatedRecord.clock_out_1,
          updatedRecord.clock_in_2,
          updatedRecord.clock_out_2
        );

        const { error } = await supabase
          .from('time_records')
          .update({ [type]: nowIso, total_minutes: total })
          .eq('id', todayRecord.id);
        if (error) throw error;
      }

      await loadData();
      alert('Ponto registrado com sucesso!');
    } catch (err: any) {
      alert('Erro ao registrar ponto: ' + err.message);
    } finally {
      setPunching(false);
    }
  };

  // Submit Vacation
  const handleSubmitVacation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !vacStart || !vacEnd) return;

    setSubmittingVac(true);
    try {
      const { data, error } = await supabase
        .from('dp_vacation_requests')
        .insert({
          employee_id: currentEmployee.id,
          start_date: vacStart,
          end_date: vacEnd,
          days_count: vacDays,
          period_type: vacPeriodType,
          sell_days: vacSellDays,
          advance_thirteenth: vacAdvance13th,
          reason: vacReason.trim() || null,
          status: 'pendente',
        })
        .select('*, employee:employees(*)')
        .single();

      if (error) throw error;

      // Notify managers
      const managers = employees.filter((e) => e.role === 'admin' || e.role === 'gerente');
      for (const m of managers.slice(0, 3)) {
        await supabase.from('notifications').insert({
          employee_id: m.id,
          type: 'dp',
          title: `Solicitação de Férias: ${currentEmployee.name}`,
          subtitle: `${vacDays} dias a partir de ${new Date(vacStart).toLocaleDateString('pt-BR')}.`,
          target_view: 'dp',
          read: false,
        });
      }

      setVacations((prev) => [data as DpVacationRequest, ...prev]);
      setShowVacationModal(false);
      setVacReason('');
      alert('Solicitação de férias enviada para aprovação do gestor e DP!');
    } catch (err: any) {
      alert('Erro ao solicitar férias: ' + err.message);
    } finally {
      setSubmittingVac(false);
    }
  };

  // Approve Vacation & Auto add to Calendar
  const handleApproveVacation = async (vac: DpVacationRequest, status: 'aprovado_gestor' | 'reprovado') => {
    if (!currentEmployee) return;
    try {
      await supabase
        .from('dp_vacation_requests')
        .update({
          status,
          approved_by: currentEmployee.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', vac.id);

      // If approved, insert into Calendar
      if (status === 'aprovado_gestor' && vac.employee) {
        await supabase.from('events').insert({
          title: `🌴 Férias: ${vac.employee.name}`,
          description: `Período de férias regulamentares de ${vac.employee.name} (${vac.days_count} dias).`,
          start_time: `${vac.start_date}T08:00:00`,
          end_time: `${vac.end_date}T18:00:00`,
          created_by: currentEmployee.id,
        });
      }

      // Notify employee
      await supabase.from('notifications').insert({
        employee_id: vac.employee_id,
        type: 'dp',
        title: `Férias ${status === 'aprovado_gestor' ? 'Aprovadas 🌴' : 'Reprovadas ❌'}`,
        subtitle: `Sua solicitação de férias foi ${status === 'aprovado_gestor' ? 'aprovada' : 'reprovada'}.`,
        target_view: 'dp',
        read: false,
      });

      setVacations((prev) =>
        prev.map((v) => (v.id === vac.id ? { ...v, status, approved_by: currentEmployee.id } : v))
      );
      alert(`Férias ${status === 'aprovado_gestor' ? 'aprovadas e adicionadas à Agenda Corporativa!' : 'reprovadas.'}`);
    } catch (err: any) {
      alert('Erro ao avaliar férias: ' + err.message);
    }
  };

  // Mark Payslip as Read
  const handleMarkPayslipRead = async (payslipId: string) => {
    try {
      await supabase
        .from('dp_payslips')
        .update({ read_at: new Date().toISOString() })
        .eq('id', payslipId);

      setPayslips((prev) =>
        prev.map((p) => (p.id === payslipId ? { ...p, read_at: new Date().toISOString() } : p))
      );
    } catch (err) {
      console.error('Erro ao confirmar leitura:', err);
    }
  };

  // Sign EPI Term
  const handleSignEpi = async (signatureDataUrl: string) => {
    if (!signingEpi) return;
    try {
      await supabase
        .from('dp_epi_assignments')
        .update({
          signature_url: signatureDataUrl,
          signed_at: new Date().toISOString(),
        })
        .eq('id', signingEpi.id);

      setEpis((prev) =>
        prev.map((e) =>
          e.id === signingEpi.id
            ? { ...e, signature_url: signatureDataUrl, signed_at: new Date().toISOString() }
            : e
        )
      );
      setSigningEpi(null);
      alert('Termo de recebimento de EPI assinado digitalmente com sucesso!');
    } catch (err: any) {
      alert('Erro ao salvar assinatura de EPI: ' + err.message);
    }
  };

  // Submit Medical Certificate
  const handleSubmitCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !certStartDate || !certDays) return;

    setSubmittingCert(true);
    try {
      let fileUrl = null;
      let fileName = null;

      if (certFile) {
        const fileExt = certFile.name.split('.').pop();
        const filePath = `certificates/${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage.from('forms').upload(filePath, certFile);
        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(filePath);
          fileUrl = urlData.publicUrl;
          fileName = certFile.name;
        }
      }

      const { data, error } = await supabase
        .from('medical_certificates')
        .insert({
          employee_id: currentEmployee.id,
          start_date: certStartDate,
          days_off: certDays,
          cid: certCid.trim() || null,
          doctor_name: certDoctor.trim() || null,
          doctor_crm: certCrm.trim() || null,
          file_url: fileUrl,
          file_name: fileName,
          notes: certNotes.trim() || null,
          status: 'pendente',
        })
        .select('*, employee:employees(*)')
        .single();

      if (error) throw error;

      setCertificates((prev) => [data as MedicalCertificate, ...prev]);
      setShowNewCertModal(false);
      setCertStartDate('');
      setCertDays(1);
      setCertCid('');
      setCertDoctor('');
      setCertCrm('');
      setCertFile(null);
      setCertNotes('');
      alert('Atestado médico enviado com sucesso para homologação do DP!');
    } catch (err: any) {
      alert('Erro ao enviar atestado: ' + err.message);
    } finally {
      setSubmittingCert(false);
    }
  };

  // Submit Time Adjustment
  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !adjDate || !adjReason.trim()) return;

    setSubmittingAdj(true);
    try {
      const { data, error } = await supabase
        .from('time_adjustments')
        .insert({
          employee_id: currentEmployee.id,
          record_date: adjDate,
          time_type: adjTimeType,
          adjustment_type: adjType,
          requested_time: adjRequestedTime ? `${adjDate}T${adjRequestedTime}:00` : null,
          reason: adjReason.trim(),
          status: 'pendente',
        })
        .select('*, employee:employees(*)')
        .single();

      if (error) throw error;

      setAdjustments((prev) => [data as TimeAdjustment, ...prev]);
      setShowNewAdjModal(false);
      setAdjDate('');
      setAdjRequestedTime('');
      setAdjReason('');
      alert('Solicitação de ajuste de ponto enviada com sucesso!');
    } catch (err: any) {
      alert('Erro ao solicitar ajuste: ' + err.message);
    } finally {
      setSubmittingAdj(false);
    }
  };

  // Format Time HH:MM
  const formatTime = (iso?: string | null) => {
    if (!iso) return '--:--';
    const d = new Date(iso);
    return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  };

  // Format duration
  const formatMinutes = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  };

  const totalWorkedMinutes = monthlyRecords.reduce((acc, r) => acc + (r.total_minutes || 0), 0);
  const expectedMonthlyHours = monthlyRecords.length * 8;
  const balanceHours = totalWorkedMinutes / 60 - expectedMonthlyHours;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-[#172545] pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Clock className="w-7 h-7 text-emerald-400" />
            Departamento Pessoal (DP)
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Ponto eletrônico digital, férias, holerites, controle de EPIs e conformidade trabalhista.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {activeTab === 'ferias' && (
            <button
              onClick={() => setShowVacationModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl font-medium shadow-lg shadow-amber-600/30 transition-all text-sm"
            >
              <Palmtree className="w-4 h-4" />
              Programar / Solicitar Férias
            </button>
          )}

          {activeTab === 'atestados' && (
            <button
              onClick={() => setShowNewCertModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl font-medium shadow-lg shadow-emerald-600/30 transition-all text-sm"
            >
              <Upload className="w-4 h-4" />
              Enviar Atestado Médico
            </button>
          )}

          {activeTab === 'ajustes' && (
            <button
              onClick={() => setShowNewAdjModal(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-blue-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Solicitar Ajuste de Ponto
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('bater_ponto')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'bater_ponto'
              ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Bater Ponto Diário</span>
        </button>

        <button
          onClick={() => setActiveTab('espelho')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'espelho'
              ? 'bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          <span>Espelho & Banco de Horas</span>
        </button>

        <button
          onClick={() => setActiveTab('ferias')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'ferias'
              ? 'bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Palmtree className="w-4 h-4" />
          <span>Gestão de Férias</span>
          {vacations.filter((v) => v.status === 'pendente').length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
              {vacations.filter((v) => v.status === 'pendente').length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('holerites')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'holerites'
              ? 'bg-purple-600/20 text-purple-400 border border-purple-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Holerites & Rendimentos</span>
        </button>

        <button
          onClick={() => setActiveTab('epis')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'epis'
              ? 'bg-teal-600/20 text-teal-400 border border-teal-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Shield className="w-4 h-4" />
          <span>Ficha de EPIs & Equipamentos</span>
        </button>

        <button
          onClick={() => setActiveTab('atestados')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'atestados'
              ? 'bg-teal-600/20 text-teal-400 border border-teal-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          <span>Atestados Médicos</span>
        </button>

        <button
          onClick={() => setActiveTab('ajustes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'ajustes'
              ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Ajustes & Abonos</span>
        </button>
      </div>

      {/* TAB: BATER PONTO */}
      {activeTab === 'bater_ponto' && (
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-[#0b1428] rounded-2xl border border-[#172545] p-6 sm:p-8 space-y-6 shadow-xl relative overflow-hidden">
            <div className="text-center space-y-2">
              <span className="text-xs font-semibold text-emerald-400 uppercase tracking-widest bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                Relógio de Ponto em Tempo Real
              </span>
              <div className="text-4xl sm:text-6xl font-extrabold text-white font-mono tracking-tight py-2">
                {currentTime.toLocaleTimeString('pt-BR')}
              </div>
              <p className="text-sm text-slate-400">
                {currentTime.toLocaleDateString('pt-BR', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>

            {/* Geo status */}
            <div className="flex items-center justify-center gap-2 text-xs text-slate-400 bg-[#070d1e] p-2.5 rounded-xl border border-[#1e2d54]">
              <MapPin className="w-4 h-4 text-emerald-400" />
              {geoCoords ? (
                <span>Geolocalização Ativa: {geoCoords.lat.toFixed(4)}, {geoCoords.lng.toFixed(4)}</span>
              ) : (
                <span>Geolocalização padrão de rede corporativa</span>
              )}
            </div>

            {/* Punches Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-center space-y-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">1ª Entrada</span>
                <p className="text-lg font-bold font-mono text-emerald-400">
                  {formatTime(todayRecord?.clock_in_1)}
                </p>
                <button
                  disabled={punching || Boolean(todayRecord?.clock_in_1)}
                  onClick={() => handlePunchClock('clock_in_1')}
                  className="w-full mt-2 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-lg text-xs font-semibold transition-all shadow-md"
                >
                  {todayRecord?.clock_in_1 ? 'Registrado' : 'Registrar'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-center space-y-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">1ª Saída (Almoço)</span>
                <p className="text-lg font-bold font-mono text-amber-400">
                  {formatTime(todayRecord?.clock_out_1)}
                </p>
                <button
                  disabled={punching || !todayRecord?.clock_in_1 || Boolean(todayRecord?.clock_out_1)}
                  onClick={() => handlePunchClock('clock_out_1')}
                  className="w-full mt-2 py-2 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-lg text-xs font-semibold transition-all shadow-md"
                >
                  {todayRecord?.clock_out_1 ? 'Registrado' : 'Registrar'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-center space-y-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">2ª Entrada (Retorno)</span>
                <p className="text-lg font-bold font-mono text-blue-400">
                  {formatTime(todayRecord?.clock_in_2)}
                </p>
                <button
                  disabled={punching || !todayRecord?.clock_out_1 || Boolean(todayRecord?.clock_in_2)}
                  onClick={() => handlePunchClock('clock_in_2')}
                  className="w-full mt-2 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-lg text-xs font-semibold transition-all shadow-md"
                >
                  {todayRecord?.clock_in_2 ? 'Registrado' : 'Registrar'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-center space-y-1">
                <span className="text-[11px] font-semibold text-slate-400 uppercase">2ª Saída (Fim)</span>
                <p className="text-lg font-bold font-mono text-purple-400">
                  {formatTime(todayRecord?.clock_out_2)}
                </p>
                <button
                  disabled={punching || !todayRecord?.clock_in_2 || Boolean(todayRecord?.clock_out_2)}
                  onClick={() => handlePunchClock('clock_out_2')}
                  className="w-full mt-2 py-2 bg-purple-600 hover:bg-purple-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-lg text-xs font-semibold transition-all shadow-md"
                >
                  {todayRecord?.clock_out_2 ? 'Registrado' : 'Registrar'}
                </button>
              </div>
            </div>
          </div>

          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-6 space-y-4 shadow-xl flex flex-col justify-between">
            <div>
              <h3 className="font-bold text-white text-base flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                Resumo da Jornada de Hoje
              </h3>
              <p className="text-xs text-slate-400 mt-1">Horas trabalhadas contabilizadas</p>

              <div className="mt-6 space-y-4">
                <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
                  <span className="text-xs text-slate-400">Tempo Trabalhado Hoje</span>
                  <p className="text-2xl font-bold font-mono text-emerald-400 mt-1">
                    {formatMinutes(todayRecord?.total_minutes || 0)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54]">
                  <span className="text-xs text-slate-400">Carga Diária Prevista</span>
                  <p className="text-2xl font-bold font-mono text-slate-200 mt-1">08h 00m</p>
                </div>
              </div>
            </div>

            <div className="p-3 bg-blue-950/20 border border-blue-500/20 rounded-xl text-xs text-blue-300">
              💡 Lembre-se de registrar o intervalo de almoço com no mínimo 1 hora de descanso conforme a CLT.
            </div>
          </div>
        </div>
      )}

      {/* TAB: FÉRIAS */}
      {activeTab === 'ferias' && (
        <div className="space-y-6">
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Período Aquisitivo</span>
              <p className="text-xl font-bold text-white mt-1">2025 / 2026</p>
              <span className="text-xs text-emerald-400 mt-1 block">30 dias disponíveis para agendamento</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Férias Agendadas</span>
              <p className="text-xl font-bold text-amber-400 mt-1">
                {vacations.filter((v) => v.status === 'aprovado_gestor').length} aprovada(s)
              </p>
              <span className="text-xs text-slate-400 mt-1 block">Sincronizadas com o Calendário</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Abono Pecuniário</span>
              <p className="text-xl font-bold text-blue-400 mt-1">Opção de 10 dias</p>
              <span className="text-xs text-slate-400 mt-1 block">Permitida conversão em dinheiro</span>
            </div>
          </div>

          {/* Vacations List */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <Palmtree className="w-5 h-5 text-amber-400" />
              Solicitações de Férias da Equipe
            </h3>

            {vacations.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Nenhuma solicitação de férias registrada.
              </div>
            ) : (
              <div className="grid gap-3">
                {vacations.map((v) => (
                  <div
                    key={v.id}
                    className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-amber-500/10 rounded-xl text-amber-400 border border-amber-500/20">
                        <Palmtree className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white text-sm">
                            {v.employee?.name || 'Colaborador'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              v.status === 'aprovado_gestor'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : v.status === 'reprovado'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/30'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                            }`}
                          >
                            {v.status === 'aprovado_gestor' ? 'Aprovado' : v.status === 'reprovado' ? 'Reprovado' : 'Pendente'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          De {new Date(v.start_date).toLocaleDateString('pt-BR')} até{' '}
                          {new Date(v.end_date).toLocaleDateString('pt-BR')} ({v.days_count} dias)
                          {v.sell_days && ' • Com Abono Pecuniário (10 dias)'}
                          {v.advance_thirteenth && ' • Com Adiantamento do 13º'}
                        </p>
                      </div>
                    </div>

                    {canManageDP && v.status === 'pendente' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleApproveVacation(v, 'reprovado')}
                          className="px-3 py-1.5 bg-red-600/20 text-red-300 border border-red-500/30 rounded-xl text-xs font-semibold hover:bg-red-600/30 transition-all"
                        >
                          Reprovar
                        </button>
                        <button
                          onClick={() => handleApproveVacation(v, 'aprovado_gestor')}
                          className="px-4 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-500 transition-all shadow-md shadow-emerald-600/30"
                        >
                          Aprovar Férias
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: HOLERITES DIGITAIS */}
      {activeTab === 'holerites' && (
        <div className="space-y-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-purple-400" />
                  Holerites & Contracheques Digitais
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Consulte e baixe seus recibos mensais de salário</p>
              </div>
            </div>

            {payslips.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Nenhum holerite disponível no momento.
              </div>
            ) : (
              <div className="grid gap-3">
                {payslips.map((p) => (
                  <div
                    key={p.id}
                    className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-purple-500/30 transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-purple-500/10 rounded-xl text-purple-400 border border-purple-500/20">
                        <Receipt className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-sm">
                            Competência: {p.reference_month} ({p.payslip_type})
                          </h4>
                          {p.read_at && (
                            <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold rounded-full border border-emerald-500/20">
                              Lido em {new Date(p.read_at).toLocaleDateString('pt-BR')}
                            </span>
                          )}
                        </div>
                        {p.net_amount && (
                          <p className="text-xs text-emerald-400 font-mono font-bold mt-1">
                            Líquido: R$ {p.net_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </p>
                        )}
                      </div>
                    </div>

                    <a
                      href={p.file_url}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => handleMarkPayslipRead(p.id)}
                      className="px-4 py-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-purple-300 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      Visualizar / Baixar PDF
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: FICHA DE EPIS */}
      {activeTab === 'epis' && (
        <div className="space-y-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Shield className="w-5 h-5 text-teal-400" />
                  Controle de EPIs & Fichas de Entrega
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">Equipamentos de Proteção Individual e termos assinados</p>
              </div>
            </div>

            {epis.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-sm">
                Nenhum registro de EPI atribuído.
              </div>
            ) : (
              <div className="grid gap-3">
                {epis.map((e) => (
                  <div
                    key={e.id}
                    className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-teal-500/10 rounded-xl text-teal-400 border border-teal-500/20">
                        <Shield className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-white text-sm">{e.item_name} (Qtd: {e.quantity})</h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                          CA: {e.ca_number || 'Conforme Norma'} • Entregue em:{' '}
                          {new Date(e.delivery_date).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {e.signature_url ? (
                        <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                          <Check className="w-4 h-4" />
                          Termo Assinado Digitalmente
                        </div>
                      ) : e.employee_id === currentEmployee?.id ? (
                        <button
                          onClick={() => setSigningEpi(e)}
                          className="px-4 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 text-white rounded-xl text-xs font-semibold shadow-md shadow-teal-600/30 flex items-center gap-1.5"
                        >
                          <PenLine className="w-4 h-4" />
                          Assinar Recebimento
                        </button>
                      ) : (
                        <span className="text-xs text-amber-400">Pendente de assinatura</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: ESPELHO DE PONTO */}
      {activeTab === 'espelho' && (
        <div className="space-y-6">
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-400">Mês de Referência:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3.5 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 font-semibold focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-6 text-xs font-semibold">
              <div className="text-right">
                <span className="text-slate-400 block">Total Trabalhado</span>
                <span className="text-emerald-400 font-mono text-sm">{formatMinutes(totalWorkedMinutes)}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-400 block">Saldo Banco</span>
                <span className={`font-mono text-sm ${balanceHours >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                  {balanceHours >= 0 ? `+${balanceHours.toFixed(1)}h` : `${balanceHours.toFixed(1)}h`}
                </span>
              </div>
            </div>
          </div>

          {/* Records Table */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-[#070d1e] border-b border-[#172545] text-[11px] uppercase font-bold text-slate-400">
                  <tr>
                    <th className="p-3.5">Data</th>
                    <th className="p-3.5">1ª Entrada</th>
                    <th className="p-3.5">1ª Saída</th>
                    <th className="p-3.5">2ª Entrada</th>
                    <th className="p-3.5">2ª Saída</th>
                    <th className="p-3.5">Total Dia</th>
                    <th className="p-3.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172545]/60">
                  {monthlyRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-[#0e1a35] transition-colors">
                      <td className="p-3.5 font-semibold text-white">
                        {new Date(rec.record_date + 'T00:00:00').toLocaleDateString('pt-BR', {
                          weekday: 'short',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </td>
                      <td className="p-3.5 font-mono">{formatTime(rec.clock_in_1)}</td>
                      <td className="p-3.5 font-mono">{formatTime(rec.clock_out_1)}</td>
                      <td className="p-3.5 font-mono">{formatTime(rec.clock_in_2)}</td>
                      <td className="p-3.5 font-mono">{formatTime(rec.clock_out_2)}</td>
                      <td className="p-3.5 font-mono font-bold text-emerald-400">{formatMinutes(rec.total_minutes)}</td>
                      <td className="p-3.5 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-semibold border border-emerald-500/20">
                          Ok
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ATESTADOS */}
      {activeTab === 'atestados' && (
        <div className="space-y-4">
          {certificates.map((cert) => (
            <div key={cert.id} className="p-4 bg-[#0b1428] border border-[#172545] rounded-2xl flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">{cert.employee?.name || 'Colaborador'}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Início: {new Date(cert.start_date).toLocaleDateString('pt-BR')} • {cert.days_off} dia(s)
                  {cert.cid && ` • CID: ${cert.cid}`}
                </p>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                cert.status === 'homologado' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/10 text-amber-400'
              }`}>
                {cert.status === 'homologado' ? 'Homologado' : 'Pendente'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* TAB: AJUSTES */}
      {activeTab === 'ajustes' && (
        <div className="space-y-4">
          {adjustments.map((adj) => (
            <div key={adj.id} className="p-4 bg-[#0b1428] border border-[#172545] rounded-2xl flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-white">{adj.employee?.name || 'Colaborador'}</h4>
                <p className="text-xs text-slate-400 mt-1">
                  Data: {new Date(adj.record_date + 'T00:00:00').toLocaleDateString('pt-BR')} • Motivo: {adj.reason}
                </p>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-400 border border-blue-500/30">
                {adj.status}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* MODAL: PROGRAMAR FÉRIAS */}
      {showVacationModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl space-y-6 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
                  <Palmtree className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Solicitar Período de Férias</h3>
                  <p className="text-xs text-slate-400">Escolha as datas conforme as regras da CLT</p>
                </div>
              </div>
              <button onClick={() => setShowVacationModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitVacation} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Data de Início *</label>
                  <input
                    type="date"
                    required
                    value={vacStart}
                    onChange={(e) => setVacStart(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Data de Término *</label>
                  <input
                    type="date"
                    required
                    value={vacEnd}
                    onChange={(e) => setVacEnd(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Qtd. de Dias</label>
                  <input
                    type="number"
                    min={5}
                    max={30}
                    value={vacDays}
                    onChange={(e) => setVacDays(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Tipo de Período</label>
                  <select
                    value={vacPeriodType}
                    onChange={(e) => setVacPeriodType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    <option value="integral">Integral (30 dias)</option>
                    <option value="1_periodo">1º Período</option>
                    <option value="2_periodo">2º Período</option>
                    <option value="3_periodo">3º Período</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vacSellDays}
                    onChange={(e) => setVacSellDays(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span>Desejo solicitar Abono Pecuniário (Venda de 10 dias)</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vacAdvance13th}
                    onChange={(e) => setVacAdvance13th(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                  />
                  <span>Desejo solicitar adiantamento da 1ª parcela do 13º salário</span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Observações (Opcional)</label>
                <textarea
                  rows={2}
                  placeholder="Informações para a escala da loja..."
                  value={vacReason}
                  onChange={(e) => setVacReason(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowVacationModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingVac}
                  className="px-5 py-2 bg-gradient-to-r from-amber-600 to-orange-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-amber-600/30"
                >
                  {submittingVac ? 'Enviando...' : 'Enviar Solicitação de Férias'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASSINATURA DE TERMO DE EPI */}
      {signingEpi && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-3">
              <h3 className="text-base font-bold text-white">Assinar Termo de Entrega de EPI</h3>
              <button onClick={() => setSigningEpi(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Declaro que recebi o EPI <strong>{signingEpi.item_name}</strong> em perfeitas condições de uso,
              comprometendo-me a utilizá-lo nas minhas atividades.
            </p>

            <div className="bg-[#070d1e] p-3 rounded-2xl border border-[#1e2d54]">
              <SignaturePad onSave={handleSignEpi} onCancel={() => setSigningEpi(null)} />
            </div>
          </div>
        </div>
      )}

      {/* MODAL: NOVO ATESTADO */}
      {showNewCertModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">Enviar Atestado Médico</h3>
              <button onClick={() => setShowNewCertModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCertificate} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Data de Início *</label>
                  <input
                    type="date"
                    required
                    value={certStartDate}
                    onChange={(e) => setCertStartDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Dias de Afastamento *</label>
                  <input
                    type="number"
                    min={1}
                    value={certDays}
                    onChange={(e) => setCertDays(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">CID (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ex: J06.9"
                    value={certCid}
                    onChange={(e) => setCertCid(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Médico / CRM</label>
                  <input
                    type="text"
                    placeholder="Ex: Dr. Roberto / CRM 12345"
                    value={certDoctor}
                    onChange={(e) => setCertDoctor(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Foto ou PDF do Atestado</label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-300"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewCertModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingCert}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-600/30"
                >
                  {submittingCert ? 'Enviando...' : 'Enviar Atestado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AJUSTE DE PONTO */}
      {showNewAdjModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">Solicitar Ajuste / Abono de Ponto</h3>
              <button onClick={() => setShowNewAdjModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdjustment} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Data do Ponto *</label>
                  <input
                    type="date"
                    required
                    value={adjDate}
                    onChange={(e) => setAdjDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Batida Afetada</label>
                  <select
                    value={adjTimeType}
                    onChange={(e) => setAdjTimeType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="clock_in_1">1ª Entrada</option>
                    <option value="clock_out_1">1ª Saída (Almoço)</option>
                    <option value="clock_in_2">2ª Entrada (Retorno)</option>
                    <option value="clock_out_2">2ª Saída (Fim)</option>
                    <option value="dia_todo">Dia Todo (Abono)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Motivo / Justificativa *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Explique o motivo do esquecimento ou serviço externo..."
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewAdjModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingAdj}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30"
                >
                  {submittingAdj ? 'Enviando...' : 'Solicitar Ajuste'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
