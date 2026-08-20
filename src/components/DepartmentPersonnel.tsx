import React, { useState, useEffect, useCallback } from 'react';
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
} from 'lucide-react';
import {
  supabase,
  type Employee,
  type TimeRecord,
  type MedicalCertificate,
  type TimeAdjustment,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';

interface DepartmentPersonnelProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

export function DepartmentPersonnel({
  currentEmployee,
  employees,
}: DepartmentPersonnelProps) {
  const [activeTab, setActiveTab] = useState<'bater_ponto' | 'espelho' | 'atestados' | 'ajustes'>('bater_ponto');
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

  const canManageDP = hasPermission(currentEmployee?.role, 'manage_dp');

  // Real-time clock updater
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Request browser geolocation once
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
    } catch (err) {
      console.error('Erro ao carregar dados de DP:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, todayStr, selectedMonth, canManageDP]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Helper to calculate total minutes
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
  const handlePunchClock = async (
    type: 'clock_in_1' | 'clock_out_1' | 'clock_in_2' | 'clock_out_2'
  ) => {
    if (!currentEmployee) return;
    setPunching(true);

    try {
      const nowIso = new Date().toISOString();

      if (!todayRecord) {
        // Insert new record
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
        // Update existing
        const updatedRecord = {
          ...todayRecord,
          [type]: nowIso,
        };
        const total = calculateTotalMinutes(
          updatedRecord.clock_in_1,
          updatedRecord.clock_out_1,
          updatedRecord.clock_in_2,
          updatedRecord.clock_out_2
        );

        const { error } = await supabase
          .from('time_records')
          .update({
            [type]: nowIso,
            total_minutes: total,
            location_lat: geoCoords?.lat || todayRecord.location_lat,
            location_lng: geoCoords?.lng || todayRecord.location_lng,
          })
          .eq('id', todayRecord.id);

        if (error) throw error;
      }

      alert('Ponto registrado com sucesso!');
      await loadData();
    } catch (err: any) {
      alert('Erro ao registrar ponto: ' + err.message);
    } finally {
      setPunching(false);
    }
  };

  // Submit Medical Certificate
  const handleSubmitCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSubmittingCert(true);

    try {
      let fileUrl: string | null = null;
      let fileName: string | null = null;

      if (certFile) {
        fileName = certFile.name;
        const fileExt = certFile.name.split('.').pop();
        const path = `atestados/${currentEmployee.id}-${Date.now()}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from('forms')
          .upload(path, certFile, { upsert: true });

        if (!uploadErr) {
          const { data: urlData } = supabase.storage.from('forms').getPublicUrl(path);
          fileUrl = urlData.publicUrl;
        }
      }

      const { error } = await supabase.from('medical_certificates').insert({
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
      });

      if (error) throw error;

      alert('Atestado médico enviado para validação com sucesso!');
      setShowNewCertModal(false);
      setCertStartDate('');
      setCertDays(1);
      setCertCid('');
      setCertDoctor('');
      setCertCrm('');
      setCertFile(null);
      setCertNotes('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao enviar atestado: ' + err.message);
    } finally {
      setSubmittingCert(false);
    }
  };

  // Review Certificate (DP/Manager)
  const handleReviewCertificate = async (
    certId: string,
    status: 'homologado' | 'recusado',
    applicantId: string
  ) => {
    if (!currentEmployee) return;
    try {
      const { error } = await supabase
        .from('medical_certificates')
        .update({
          status,
          reviewed_by: currentEmployee.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', certId);

      if (error) throw error;

      // Notify employee
      await supabase.from('notifications').insert({
        employee_id: applicantId,
        type: 'dp',
        title: `Atestado Médico ${status === 'homologado' ? 'Homologado ✅' : 'Recusado ❌'}`,
        subtitle: `Seu atestado médico foi avaliado pelo Departamento Pessoal.`,
        target_view: 'dp',
        read: false,
      });

      await loadData();
    } catch (err: any) {
      alert('Erro ao avaliar atestado: ' + err.message);
    }
  };

  // Submit Time Adjustment
  const handleSubmitAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee) return;
    setSubmittingAdj(true);

    try {
      const { error } = await supabase.from('time_adjustments').insert({
        employee_id: currentEmployee.id,
        record_date: adjDate,
        time_type: adjTimeType,
        adjustment_type: adjType,
        requested_time: adjRequestedTime ? `${adjDate}T${adjRequestedTime}:00` : null,
        reason: adjReason.trim(),
        status: 'pendente',
      });

      if (error) throw error;

      alert('Solicitação de ajuste de ponto enviada com sucesso!');
      setShowNewAdjModal(false);
      setAdjDate('');
      setAdjRequestedTime('');
      setAdjReason('');
      await loadData();
    } catch (err: any) {
      alert('Erro ao solicitar ajuste: ' + err.message);
    } finally {
      setSubmittingAdj(false);
    }
  };

  // Review Time Adjustment
  const handleReviewAdjustment = async (
    adjId: string,
    status: 'aprovado' | 'recusado',
    applicantId: string
  ) => {
    if (!currentEmployee) return;
    try {
      const { error } = await supabase
        .from('time_adjustments')
        .update({
          status,
          reviewed_by: currentEmployee.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', adjId);

      if (error) throw error;

      await supabase.from('notifications').insert({
        employee_id: applicantId,
        type: 'dp',
        title: `Ajuste de Ponto ${status === 'aprovado' ? 'Aprovado ✅' : 'Recusado ❌'}`,
        subtitle: `Sua solicitação de ajuste foi avaliada pelo seu gestor/DP.`,
        target_view: 'dp',
        read: false,
      });

      await loadData();
    } catch (err: any) {
      alert('Erro ao avaliar ajuste: ' + err.message);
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

  // Monthly stats
  const totalWorkedMinutes = monthlyRecords.reduce((acc, r) => acc + (r.total_minutes || 0), 0);
  const expectedMonthlyHours = monthlyRecords.length * 8; // 8h / day
  const balanceHours = (totalWorkedMinutes / 60) - expectedMonthlyHours;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <Clock className="w-7 h-7 text-emerald-400" />
            Departamento Pessoal (DP)
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Ponto eletrônico digital, espelho mensal, banco de horas e atestados médicos.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
          onClick={() => setActiveTab('atestados')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'atestados'
              ? 'bg-teal-600/20 text-teal-400 border border-teal-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          <span>Atestados Médicos</span>
          {certificates.filter((c) => c.status === 'pendente').length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold">
              {certificates.filter((c) => c.status === 'pendente').length}
            </span>
          )}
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

      {/* Tab 1: BATER PONTO */}
      {activeTab === 'bater_ponto' && (
        <div className="grid md:grid-cols-3 gap-6">
          {/* Relógio em Tempo Real */}
          <div className="md:col-span-1 bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl flex flex-col items-center justify-center text-center space-y-4">
            <div className="p-3 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Clock className="w-8 h-8 animate-pulse" />
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
                {currentTime.toLocaleDateString('pt-BR', {
                  weekday: 'long',
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
              <h2 className="text-4xl font-extrabold text-white tracking-tight mt-1">
                {currentTime.toLocaleTimeString('pt-BR')}
              </h2>
            </div>

            {geoCoords && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#070d1e] rounded-full text-[11px] text-slate-400 border border-[#1e2d54]">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Geolocalização Ativa</span>
              </div>
            )}
          </div>

          {/* Botões de Batida de Ponto */}
          <div className="md:col-span-2 bg-[#0b1428] rounded-2xl border border-[#172545] p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-white text-base">Registros de Hoje</h3>
              <span className="text-xs text-slate-400">
                Total acumulado:{' '}
                <strong className="text-emerald-400">
                  {formatMinutes(todayRecord?.total_minutes || 0)}
                </strong>
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              {/* Entrada 1 */}
              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">1ª Entrada</p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {formatTime(todayRecord?.clock_in_1)}
                  </p>
                </div>
                {!todayRecord?.clock_in_1 && (
                  <button
                    onClick={() => handlePunchClock('clock_in_1')}
                    disabled={punching}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-600/30 transition-all disabled:opacity-50"
                  >
                    Bater Entrada
                  </button>
                )}
              </div>

              {/* Saída 1 (Almoço) */}
              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">1ª Saída (Almoço)</p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {formatTime(todayRecord?.clock_out_1)}
                  </p>
                </div>
                {todayRecord?.clock_in_1 && !todayRecord?.clock_out_1 && (
                  <button
                    onClick={() => handlePunchClock('clock_out_1')}
                    disabled={punching}
                    className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-amber-600/30 transition-all disabled:opacity-50"
                  >
                    Bater Saída
                  </button>
                )}
              </div>

              {/* Entrada 2 (Retorno) */}
              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">2ª Entrada (Retorno)</p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {formatTime(todayRecord?.clock_in_2)}
                  </p>
                </div>
                {todayRecord?.clock_out_1 && !todayRecord?.clock_in_2 && (
                  <button
                    onClick={() => handlePunchClock('clock_in_2')}
                    disabled={punching}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-emerald-600/30 transition-all disabled:opacity-50"
                  >
                    Bater Retorno
                  </button>
                )}
              </div>

              {/* Saída 2 (Fim da Jornada) */}
              <div className="p-4 rounded-xl bg-[#070d1e] border border-[#1e2d54] flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">2ª Saída (Fim)</p>
                  <p className="text-lg font-bold text-white mt-0.5">
                    {formatTime(todayRecord?.clock_out_2)}
                  </p>
                </div>
                {todayRecord?.clock_in_2 && !todayRecord?.clock_out_2 && (
                  <button
                    onClick={() => handlePunchClock('clock_out_2')}
                    disabled={punching}
                    className="px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-semibold shadow-md shadow-red-600/30 transition-all disabled:opacity-50"
                  >
                    Bater Fim
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: ESPELHO DE PONTO & BANCO DE HORAS */}
      {activeTab === 'espelho' && (
        <div className="space-y-6">
          {/* Stats Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
              <p className="text-xs text-slate-400 font-semibold">Horas Trabalhadas (Mês)</p>
              <p className="text-2xl font-extrabold text-white mt-1">
                {formatMinutes(totalWorkedMinutes)}
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
              <p className="text-xs text-slate-400 font-semibold">Horas Previstas</p>
              <p className="text-2xl font-extrabold text-slate-300 mt-1">
                {expectedMonthlyHours}h 00m
              </p>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl">
              <p className="text-xs text-slate-400 font-semibold">Saldo Banco de Horas</p>
              <p
                className={`text-2xl font-extrabold mt-1 ${
                  balanceHours >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {balanceHours >= 0 ? `+${balanceHours.toFixed(1)}h` : `${balanceHours.toFixed(1)}h`}
              </p>
            </div>
          </div>

          {/* Month selector & Table */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h3 className="font-bold text-white text-base">Espelho de Ponto Mensal</h3>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-[#070d1e] border border-[#1e2d54] text-slate-200 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#070d1e] text-slate-400 uppercase font-semibold border-b border-[#1e2d54]">
                  <tr>
                    <th className="p-3">Data</th>
                    {canManageDP && <th className="p-3">Colaborador</th>}
                    <th className="p-3">Entrada 1</th>
                    <th className="p-3">Saída 1</th>
                    <th className="p-3">Entrada 2</th>
                    <th className="p-3">Saída 2</th>
                    <th className="p-3">Total do Dia</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#172545]">
                  {monthlyRecords.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-6 text-center text-slate-500">
                        Nenhum registro de ponto encontrado para este mês.
                      </td>
                    </tr>
                  ) : (
                    monthlyRecords.map((r) => (
                      <tr key={r.id} className="hover:bg-[#070d1e]/50 transition-colors">
                        <td className="p-3 font-semibold text-slate-200">
                          {new Date(r.record_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </td>
                        {canManageDP && (
                          <td className="p-3 font-medium text-slate-300">
                            {r.employee?.name || 'N/A'}
                          </td>
                        )}
                        <td className="p-3 text-slate-300">{formatTime(r.clock_in_1)}</td>
                        <td className="p-3 text-slate-300">{formatTime(r.clock_out_1)}</td>
                        <td className="p-3 text-slate-300">{formatTime(r.clock_in_2)}</td>
                        <td className="p-3 text-slate-300">{formatTime(r.clock_out_2)}</td>
                        <td className="p-3 font-bold text-emerald-400">
                          {formatMinutes(r.total_minutes || 0)}
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-950/70 text-emerald-300 border border-emerald-800/50 text-[10px] font-bold uppercase">
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: ATESTADOS MÉDICOS */}
      {activeTab === 'atestados' && (
        <div className="space-y-6">
          {certificates.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <FileCheck2 className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhum atestado médico registrado.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {certificates.map((cert) => (
                <div
                  key={cert.id}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-white text-base">
                        {cert.employee?.name || 'Colaborador'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Início:{' '}
                        <strong className="text-slate-200">
                          {new Date(cert.start_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </strong>{' '}
                        • Duração: <strong className="text-slate-200">{cert.days_off} dia(s)</strong>
                      </p>
                    </div>

                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full border uppercase ${
                        cert.status === 'homologado'
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/50'
                          : cert.status === 'recusado'
                          ? 'bg-red-950/80 text-red-300 border-red-800/50'
                          : 'bg-amber-950/80 text-amber-300 border-amber-800/50'
                      }`}
                    >
                      {cert.status}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs space-y-1 text-slate-300">
                    {cert.cid && (
                      <p>
                        <strong>CID:</strong> {cert.cid}
                      </p>
                    )}
                    {cert.doctor_name && (
                      <p>
                        <strong>Médico:</strong> {cert.doctor_name} {cert.doctor_crm && `(CRM: ${cert.doctor_crm})`}
                      </p>
                    )}
                    {cert.notes && <p className="text-slate-400 italic">"{cert.notes}"</p>}
                    {cert.file_url && (
                      <a
                        href={cert.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-semibold pt-1"
                      >
                        <FileText className="w-3.5 h-3.5" /> Ver anexo do atestado
                      </a>
                    )}
                  </div>

                  {canManageDP && cert.status === 'pendente' && (
                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        onClick={() =>
                          handleReviewCertificate(cert.id, 'recusado', cert.employee_id)
                        }
                        className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900/80 border border-red-800/50 text-red-300 rounded-xl text-xs font-semibold transition-all"
                      >
                        Recusar
                      </button>
                      <button
                        onClick={() =>
                          handleReviewCertificate(cert.id, 'homologado', cert.employee_id)
                        }
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/30 transition-all"
                      >
                        Homologar Atestado
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 4: AJUSTES & ABONOS */}
      {activeTab === 'ajustes' && (
        <div className="space-y-6">
          {adjustments.length === 0 ? (
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-12 text-center shadow-xl">
              <History className="w-12 h-12 text-slate-600 mx-auto mb-3 opacity-40" />
              <p className="text-slate-400 text-sm">Nenhuma solicitação de ajuste em aberto.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {adjustments.map((adj) => (
                <div
                  key={adj.id}
                  className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-xl space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-white text-base">
                        {adj.employee?.name || 'Colaborador'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Data do Ponto:{' '}
                        <strong className="text-slate-200">
                          {new Date(adj.record_date + 'T00:00:00').toLocaleDateString('pt-BR')}
                        </strong>
                      </p>
                    </div>

                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full border uppercase ${
                        adj.status === 'aprovado'
                          ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/50'
                          : adj.status === 'recusado'
                          ? 'bg-red-950/80 text-red-300 border-red-800/50'
                          : 'bg-amber-950/80 text-amber-300 border-amber-800/50'
                      }`}
                    >
                      {adj.status}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs space-y-1 text-slate-300">
                    <p>
                      <strong>Tipo de Ajuste:</strong> {adj.adjustment_type} ({adj.time_type})
                    </p>
                    <p>
                      <strong>Justificativa:</strong> {adj.reason}
                    </p>
                    {adj.requested_time && (
                      <p>
                        <strong>Horário Solicitado:</strong>{' '}
                        {new Date(adj.requested_time).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    )}
                  </div>

                  {canManageDP && adj.status === 'pendente' && (
                    <div className="pt-2 flex justify-end gap-2">
                      <button
                        onClick={() => handleReviewAdjustment(adj.id, 'recusado', adj.employee_id)}
                        className="px-3 py-1.5 bg-red-950/60 hover:bg-red-900/80 border border-red-800/50 text-red-300 rounded-xl text-xs font-semibold transition-all"
                      >
                        Recusar
                      </button>
                      <button
                        onClick={() => handleReviewAdjustment(adj.id, 'aprovado', adj.employee_id)}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/30 transition-all"
                      >
                        Aprovar Ajuste
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Enviar Atestado Médico */}
      {showNewCertModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewCertModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-emerald-400">
                <FileCheck2 className="w-5 h-5" />
                Enviar Atestado Médico
              </h2>
              <button onClick={() => setShowNewCertModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCertificate} className="space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Data de Início do Afastamento
                  </label>
                  <input
                    type="date"
                    value={certStartDate}
                    onChange={(e) => setCertStartDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Quantidade de Dias
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={certDays}
                    onChange={(e) => setCertDays(parseInt(e.target.value, 10))}
                    required
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">CID (Opcional)</label>
                  <input
                    type="text"
                    value={certCid}
                    onChange={(e) => setCertCid(e.target.value)}
                    placeholder="Ex: J06"
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Nome do Médico</label>
                  <input
                    type="text"
                    value={certDoctor}
                    onChange={(e) => setCertDoctor(e.target.value)}
                    placeholder="Dr. Nome"
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">CRM</label>
                  <input
                    type="text"
                    value={certCrm}
                    onChange={(e) => setCertCrm(e.target.value)}
                    placeholder="Ex: 12345/SP"
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Foto ou PDF do Atestado
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  required
                  onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-400 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Observações</label>
                <textarea
                  value={certNotes}
                  onChange={(e) => setCertNotes(e.target.value)}
                  rows={2}
                  placeholder="Informações complementares..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewCertModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingCert}
                  className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/30 transition-all disabled:opacity-50"
                >
                  {submittingCert ? 'Enviando...' : 'Enviar Atestado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Solicitar Ajuste de Ponto */}
      {showNewAdjModal && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowNewAdjModal(false)}
        >
          <div
            className="bg-[#0b1428] border border-[#172545] rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white flex items-center gap-2 text-blue-400">
                <History className="w-5 h-5" />
                Solicitar Ajuste / Abono de Ponto
              </h2>
              <button onClick={() => setShowNewAdjModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitAdjustment} className="space-y-3.5">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Data do Registro</label>
                  <input
                    type="date"
                    value={adjDate}
                    onChange={(e) => setAdjDate(e.target.value)}
                    required
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Batida Afetada</label>
                  <select
                    value={adjTimeType}
                    onChange={(e) => setAdjTimeType(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="clock_in_1">1ª Entrada</option>
                    <option value="clock_out_1">1ª Saída (Almoço)</option>
                    <option value="clock_in_2">2ª Entrada (Retorno)</option>
                    <option value="clock_out_2">2ª Saída (Fim)</option>
                    <option value="dia_todo">Dia Todo (Abono)</option>
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Motivo do Ajuste</label>
                  <select
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  >
                    <option value="esquecimento">Esquecimento de Batida</option>
                    <option value="servico_externo">Serviço Externo / Reunião</option>
                    <option value="falha_sistema">Falha no Sistema</option>
                    <option value="abono_declaracao">Declaração de Horas</option>
                    <option value="outro">Outro Motivo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Horário Correto (HH:MM)
                  </label>
                  <input
                    type="time"
                    value={adjRequestedTime}
                    onChange={(e) => setAdjRequestedTime(e.target.value)}
                    className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Justificativa Detalhada</label>
                <textarea
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  required
                  rows={3}
                  placeholder="Explique o motivo para o seu gestor..."
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewAdjModal(false)}
                  className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={submittingAdj}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 transition-all disabled:opacity-50"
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
