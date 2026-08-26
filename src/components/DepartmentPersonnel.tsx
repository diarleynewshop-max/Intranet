import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Clock,
  CalendarCheck,
  FileCheck2,
  Upload,
  History,
  FileText,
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
  Lock,
  Building2,
  User,
  AlertCircle,
  Printer,
  Bell,
  RotateCcw,
  Info,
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
  type EmployeeConfidential,
} from '@/lib/supabase';
import { hasPermission } from '@/lib/permissions';
import { SignaturePad } from '@/components/SignaturePad';

interface DepartmentPersonnelProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type DPTab = 'ferias' | 'holerites' | 'epis' | 'atestados' | 'espelho' | 'ajustes';

export function DepartmentPersonnel({
  currentEmployee,
  employees,
}: DepartmentPersonnelProps) {
  const [activeTab, setActiveTab] = useState<DPTab>('ferias');

  const [currentTime, setCurrentTime] = useState(new Date());
  const [loading, setLoading] = useState(true);

  /*
    CPF nao vem mais junto de employees (aquela tabela e lida por todo
    colaborador). Vem de employee_confidential, cuja RLS devolve so a
    propria linha para quem nao e DP/RH.
  */
  const [cpfMap, setCpfMap] = useState<Record<string, string>>({});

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
  const [certFilterTab, setCertFilterTab] = useState<'todos' | 'pendentes' | 'homologados' | 'recusados'>('todos');
  const [certSearch, setCertSearch] = useState('');
  const [certStoreFilter, setCertStoreFilter] = useState('');
  const [viewingCertFile, setViewingCertFile] = useState<MedicalCertificate | null>(null);
  const [rejectingCert, setRejectingCert] = useState<MedicalCertificate | null>(null);
  const [rejectReason, setRejectReason] = useState('');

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
  const [payNetAmount, setPayNetAmount] = useState('');
  const [payGrossAmount, setPayGrossAmount] = useState('');
  const [payDeductions, setPayDeductions] = useState('');
  const [payFile, setPayFile] = useState<File | null>(null);
  const [uploadingPay, setUploadingPay] = useState(false);
  const [payslipSearch, setPayslipSearch] = useState('');
  const [payslipMonthFilter, setPayslipMonthFilter] = useState('');

  // 3. EPIs State
  const [epis, setEpis] = useState<DpEpiAssignment[]>([]);
  const [showNewEpiModal, setShowNewEpiModal] = useState(false);
  const [epiEmpId, setEpiEmpId] = useState('');
  const [epiItem, setEpiItem] = useState('');
  const [epiCa, setEpiCa] = useState('');
  const [epiQty, setEpiQty] = useState(1);
  const [epiDeliveryDate, setEpiDeliveryDate] = useState(new Date().toISOString().slice(0, 10));
  const [epiReturnDate, setEpiReturnDate] = useState('');
  const [epiNotes, setEpiNotes] = useState('');
  const [savingEpi, setSavingEpi] = useState(false);
  const [signingEpi, setSigningEpi] = useState<DpEpiAssignment | null>(null);
  const [epiTermsAccepted, setEpiTermsAccepted] = useState(false);
  const [viewingTermEpi, setViewingTermEpi] = useState<DpEpiAssignment | null>(null);
  const [epiFilterTab, setEpiFilterTab] = useState<'todos' | 'pendentes' | 'assinados'>('todos');
  const [epiSearch, setEpiSearch] = useState('');
  const [epiEmployeeFilter, setEpiEmployeeFilter] = useState('');

  const canManageDP = hasPermission(currentEmployee?.role, 'manage_dp');
  const canManageEpi = canManageDP || ['admin', 'gerente', 'supervisor'].includes(currentEmployee?.role || '');
  const isStoreManager = ['gerente', 'supervisor'].includes(currentEmployee?.role || '');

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

      // 3. Load Medical Certificates (RH/DP sees all, Store Manager sees their store + self, Employee sees self)
      let certQuery = supabase
        .from('medical_certificates')
        .select('*, employee:employees!employee_id(*, company:companies(*)), reviewer:employees!reviewed_by(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP && !isStoreManager) {
        certQuery = certQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: cData } = await certQuery;
      if (cData) {
        let certs = cData as MedicalCertificate[];
        if (!canManageDP && isStoreManager) {
          certs = certs.filter(
            (c) =>
              c.employee_id === currentEmployee.id ||
              (c.employee && c.employee.company_id === currentEmployee.company_id)
          );
        }
        setCertificates(certs);
      }

      // 4. Load Time Adjustments
      let adjQuery = supabase
        .from('time_adjustments')
        .select('*, employee:employees!employee_id(*), reviewer:employees!reviewed_by(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP) {
        adjQuery = adjQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: aData } = await adjQuery;
      if (aData) setAdjustments(aData as TimeAdjustment[]);

      // 5. Load Férias
      let vacQuery = supabase
        .from('dp_vacation_requests')
        .select('*, employee:employees!employee_id(*), approver:employees!approved_by(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP) {
        vacQuery = vacQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: vData } = await vacQuery;
      if (vData) setVacations(vData as DpVacationRequest[]);

      // 6. Load Holerites
      let payQuery = supabase
        .from('dp_payslips')
        .select('*, employee:employees!employee_id(*)')
        .order('reference_month', { ascending: false });

      if (!canManageDP) {
        payQuery = payQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: pData } = await payQuery;
      if (pData) setPayslips(pData as DpPayslip[]);

      // 7. Load EPIs
      let epiQuery = supabase
        .from('dp_epi_assignments')
        .select('*, employee:employees!employee_id(*)')
        .order('created_at', { ascending: false });

      if (!canManageDP) {
        epiQuery = epiQuery.eq('employee_id', currentEmployee.id);
      }

      const { data: eData } = await epiQuery;
      if (eData) setEpis(eData as DpEpiAssignment[]);

      // 8. CPFs. Sem filtro no client: a politica decide o que volta.
      const { data: confData } = await supabase
        .from('employee_confidential')
        .select('employee_id, cpf');

      if (confData) {
        setCpfMap(
          Object.fromEntries(
            (confData as EmployeeConfidential[])
              .filter((c) => c.cpf)
              .map((c) => [c.employee_id, c.cpf as string])
          )
        );
      }
    } catch (err) {
      console.error('Erro ao carregar dados de DP:', err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee, todayStr, selectedMonth, canManageDP]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Retorna vazio quando o usuario nao tem permissao de ver aquele CPF.
  const cpfOf = useCallback(
    (empId?: string | null) => (empId ? cpfMap[empId] || '' : ''),
    [cpfMap]
  );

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
        .select('*, employee:employees!employee_id(*)')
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

  // Upload & Distribute Payslip from Accounting (PDF linked by Employee, CPF, and Legal Company Name)
  const handleUploadPayslip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payEmpId || !payMonth || !payFile) {
      alert('Por favor, selecione o colaborador, o mês de competência e anexe o PDF do holerite.');
      return;
    }

    const targetEmp = employees.find((emp) => emp.id === payEmpId);
    if (!targetEmp) return;

    setUploadingPay(true);
    try {
      const fileExt = payFile.name.split('.').pop()?.toLowerCase() || 'pdf';
      const cleanDoc = (cpfOf(targetEmp.id) || targetEmp.name).replace(/\D/g, '') || targetEmp.id.slice(0, 6);
      const cleanFileName = `holerite_${cleanDoc}_${payMonth}_${Date.now()}.${fileExt}`;
      const filePath = `payslips/${cleanFileName}`;

      const { error: uploadErr } = await supabase.storage
        .from('forms')
        .upload(filePath, payFile, { upsert: true });

      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage.from('forms').getPublicUrl(filePath);

      const netNum = payNetAmount ? parseFloat(payNetAmount.replace(',', '.')) : null;
      const grossNum = payGrossAmount ? parseFloat(payGrossAmount.replace(',', '.')) : null;
      const dedNum = payDeductions ? parseFloat(payDeductions.replace(',', '.')) : null;

      const { error: insertErr } = await supabase.from('dp_payslips').insert({
        employee_id: targetEmp.id,
        reference_month: payMonth,
        payslip_type: payType,
        file_url: urlData.publicUrl,
        file_name: payFile.name,
        net_amount: isNaN(netNum as number) ? null : netNum,
        gross_amount: isNaN(grossNum as number) ? null : grossNum,
        deductions_amount: isNaN(dedNum as number) ? null : dedNum,
        employee_cpf: cpfOf(targetEmp.id) || null,
        company_legal_name: targetEmp.legal_company_name || targetEmp.company?.legal_name || targetEmp.company?.name || null,
        created_by: currentEmployee?.id,
      });

      if (insertErr) throw insertErr;

      // Disparar notificação para o colaborador
      await supabase.from('notifications').insert({
        employee_id: targetEmp.id,
        type: 'dp',
        title: `Novo Holerite Disponível 📄 (${payMonth})`,
        subtitle: `Seu holerite de ${payMonth} foi publicado pela contabilidade. Clique para conferir e confirmar o recebimento.`,
        target_view: 'dp',
        read: false,
      });

      alert(`Holerite de ${targetEmp.name} (CPF: ${cpfOf(targetEmp.id) || 'Não cadastrado'} • Empresa: ${targetEmp.legal_company_name || targetEmp.company?.name || 'Órbita'}) publicado com sucesso!`);
      setShowUploadPayslipModal(false);
      setPayFile(null);
      setPayNetAmount('');
      setPayGrossAmount('');
      setPayDeductions('');
      setPayEmpId('');
      loadData();
    } catch (err: any) {
      console.error('Erro ao publicar holerite:', err);
      alert('Erro ao publicar holerite: ' + err.message);
    } finally {
      setUploadingPay(false);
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

  // 1. Create/Deliver EPI Assignment (RH, Gerente, DP, Admin)
  const handleCreateEpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!epiEmpId || !epiItem.trim()) {
      alert('Por favor, selecione o colaborador e informe o nome do EPI/Equipamento.');
      return;
    }

    const targetEmp = employees.find((emp) => emp.id === epiEmpId);
    if (!targetEmp) return;

    setSavingEpi(true);
    try {
      const { data: newEpi, error: insertErr } = await supabase
        .from('dp_epi_assignments')
        .insert({
          employee_id: targetEmp.id,
          item_name: epiItem.trim(),
          ca_number: epiCa.trim() || null,
          quantity: Number(epiQty) || 1,
          delivery_date: epiDeliveryDate || new Date().toISOString().slice(0, 10),
          return_date: epiReturnDate || null,
          status: 'em_uso',
          notes: epiNotes.trim() || null,
          created_by: currentEmployee?.id,
        })
        .select('*, employee:employees!employee_id(*)')
        .single();

      if (insertErr) throw insertErr;

      // Send immediate notification to employee
      await supabase.from('notifications').insert({
        employee_id: targetEmp.id,
        type: 'dp',
        title: 'Novo EPI Entregue - Assinatura Obrigatória 🛡️',
        subtitle: `Você recebeu o EPI "${epiItem.trim()}" (${epiCa.trim() ? `CA: ${epiCa.trim()}` : 'Conforme Norma'}). Acesse o DP para assinar o termo de recebimento.`,
        target_view: 'dp',
        read: false,
      });

      if (newEpi) {
        setEpis((prev) => [newEpi as DpEpiAssignment, ...prev]);
      } else {
        loadData();
      }

      alert(`EPI "${epiItem.trim()}" atribuído com sucesso para ${targetEmp.name}! O colaborador foi notificado para assinar o termo.`);
      setShowNewEpiModal(false);
      setEpiItem('');
      setEpiCa('');
      setEpiQty(1);
      setEpiNotes('');
      setEpiReturnDate('');
    } catch (err: any) {
      console.error('Erro ao registrar EPI:', err);
      alert('Erro ao registrar EPI: ' + err.message);
    } finally {
      setSavingEpi(false);
    }
  };

  // 2. Sign EPI Term
  const handleSignEpi = async (signatureDataUrl: string) => {
    if (!signingEpi) return;
    if (!epiTermsAccepted) {
      alert('Confirme a leitura do termo antes de assinar.');
      return;
    }
    try {
      await supabase
        .from('dp_epi_assignments')
        .update({
          signature_url: signatureDataUrl,
          signed_at: new Date().toISOString(),
          acceptance_text: 'Li e declaro ciência das responsabilidades e do uso correto do EPI.',
          accepted_at: new Date().toISOString(),
        })
        .eq('id', signingEpi.id);

      setEpis((prev) =>
        prev.map((e) =>
          e.id === signingEpi.id
            ? { ...e, signature_url: signatureDataUrl, signed_at: new Date().toISOString(), acceptance_text: 'Li e declaro ciência das responsabilidades e do uso correto do EPI.', accepted_at: new Date().toISOString() }
            : e
        )
      );
      setSigningEpi(null);
      alert('Termo de recebimento de EPI assinado digitalmente com sucesso! Comprovante emitido.');
    } catch (err: any) {
      alert('Erro ao salvar assinatura de EPI: ' + err.message);
    }
  };

  // 3. Send reminder to employee
  const handleSendEpiReminder = async (epi: DpEpiAssignment) => {
    try {
      await supabase.from('notifications').insert({
        employee_id: epi.employee_id,
        type: 'dp',
        title: 'Lembrete: Assinatura de Ficha de EPI Pendente ⚠️',
        subtitle: `Por favor, assine digitalmente o recebimento do EPI "${epi.item_name}" no seu painel de DP.`,
        target_view: 'dp',
        read: false,
      });
      alert(`Lembrete de assinatura enviado para o colaborador com sucesso!`);
    } catch (err: any) {
      alert('Erro ao enviar lembrete: ' + err.message);
    }
  };

  // 4. Update EPI status (devolver, danificado, descartado)
  const handleUpdateEpiStatus = async (epiId: string, newStatus: DpEpiAssignment['status']) => {
    try {
      const updates: any = { status: newStatus };
      if (newStatus === 'devolvido') {
        updates.return_date = new Date().toISOString().slice(0, 10);
      }
      await supabase.from('dp_epi_assignments').update(updates).eq('id', epiId);

      setEpis((prev) =>
        prev.map((e) => (e.id === epiId ? { ...e, ...updates } : e))
      );
      alert(`Status do EPI atualizado para "${newStatus}".`);
    } catch (err: any) {
      alert('Erro ao atualizar status: ' + err.message);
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

      // Envio do atestado médico no Supabase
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
        .select('*, employee:employees!employee_id(*, company:companies(*))')
        .single();

      if (error) throw error;

      setCertificates((prev) => [data as MedicalCertificate, ...prev]);

      // Sincronização direta e imediata com a Agenda Corporativa & Escala da Loja
      const startDateObj = new Date(certStartDate + 'T00:00:00');
      const endDateObj = new Date(startDateObj);
      endDateObj.setDate(startDateObj.getDate() + (certDays - 1));
      const endDateStr = endDateObj.toISOString().slice(0, 10);
      const storeName = currentEmployee.company?.name || currentEmployee.legal_company_name || 'Loja / Unidade';

      try {
        const { data: createdEvent } = await supabase
          .from('events')
          .insert({
            title: `🩺 Atestado Médico: ${currentEmployee.name}`,
            description: `Colaborador ausente por Atestado Médico (${certDays} dia(s)).\nPeríodo: ${startDateObj.toLocaleDateString('pt-BR')} até ${endDateObj.toLocaleDateString('pt-BR')}.\nUnidade: ${storeName}.${certCid ? ` CID: ${certCid}.` : ''}`,
            location: `${storeName} (Escala da Loja)`,
            start_time: `${certStartDate}T08:00:00`,
            end_time: `${endDateStr}T18:00:00`,
            created_by: currentEmployee.id,
          })
          .select('id')
          .single();

        if (createdEvent) {
          const storeManagers = employees.filter(
            (emp) =>
              emp.company_id === currentEmployee.company_id &&
              ['gerente', 'supervisor'].includes(emp.role)
          );
          const attendeeIds = Array.from(new Set([currentEmployee.id, ...storeManagers.map((m) => m.id)]));
          for (const attId of attendeeIds) {
            await supabase.from('event_attendees').insert({
              event_id: createdEvent.id,
              employee_id: attId,
              status: 'accepted',
            });
          }
        }
      } catch (calErr) {
        console.warn('Erro ao sincronizar atestado com a Agenda Corporativa:', calErr);
      }

      // Notificar Gerente da Loja do colaborador e gestores de RH/DP
      const storeManagers = employees.filter(
        (emp) =>
          emp.company_id === currentEmployee.company_id &&
          ['gerente', 'supervisor'].includes(emp.role) &&
          emp.id !== currentEmployee.id
      );

      const dpManagers = employees.filter(
        (emp) => hasPermission(emp.role, 'manage_dp') && emp.id !== currentEmployee.id
      );

      const targetManagerIds = Array.from(
        new Set([...storeManagers.map((m) => m.id), ...dpManagers.map((m) => m.id)])
      );

      for (const mgrId of targetManagerIds) {
        await supabase.from('notifications').insert({
          employee_id: mgrId,
          type: 'dp',
          title: `Novo Atestado Médico Enviado 🩺 (${currentEmployee.name})`,
          subtitle: `${currentEmployee.name} ausente por ${certDays} dia(s) (${startDateObj.toLocaleDateString('pt-BR')} a ${endDateObj.toLocaleDateString('pt-BR')}). Sincronizado na Agenda da Loja!`,
          target_view: 'dp',
          read: false,
        });
      }

      setShowNewCertModal(false);
      setCertStartDate('');
      setCertDays(1);
      setCertCid('');
      setCertDoctor('');
      setCertCrm('');
      setCertFile(null);
      setCertNotes('');
      alert('Atestado médico enviado com sucesso! O período de afastamento foi adicionado diretamente à Agenda Corporativa para controle da escala da loja.');
    } catch (err: any) {
      alert('Erro ao enviar atestado: ' + err.message);
    } finally {
      setSubmittingCert(false);
    }
  };

  // Approve / Homologate or Reject Medical Certificate (RH and Store Manager)
  const handleApproveCertificate = async (
    cert: MedicalCertificate,
    newStatus: 'homologado' | 'recusado',
    justification?: string
  ) => {
    if (!currentEmployee) return;
    try {
      const { error } = await supabase
        .from('medical_certificates')
        .update({
          status: newStatus,
          reviewed_by: currentEmployee.id,
          reviewed_at: new Date().toISOString(),
          notes: justification || cert.notes || null,
        })
        .eq('id', cert.id);

      if (error) throw error;

      // Se recusado, remover o evento da Agenda para não bloquear a escala
      if (newStatus === 'recusado') {
        try {
          await supabase
            .from('events')
            .delete()
            .eq('created_by', cert.employee_id)
            .ilike('title', `%Atestado Médico: ${cert.employee?.name || ''}%`)
            .gte('start_time', `${cert.start_date}T00:00:00`);
        } catch (delErr) {
          console.warn('Erro ao remover afastamento da Agenda:', delErr);
        }
      }

      setCertificates((prev) =>
        prev.map((c) =>
          c.id === cert.id
            ? {
                ...c,
                status: newStatus,
                reviewed_by: currentEmployee.id,
                reviewed_at: new Date().toISOString(),
                reviewer: currentEmployee,
                notes: justification || c.notes,
              }
            : c
        )
      );

      // Notificar o colaborador
      await supabase.from('notifications').insert({
        employee_id: cert.employee_id,
        type: 'dp',
        title:
          newStatus === 'homologado'
            ? 'Atestado Médico Homologado 🩺✓'
            : 'Atestado Médico Recusado ⚠️',
        subtitle:
          newStatus === 'homologado'
            ? `Seu atestado médico de ${cert.days_off} dia(s) a partir de ${new Date(cert.start_date + 'T00:00:00').toLocaleDateString('pt-BR')} foi homologado.`
            : `Seu atestado médico foi recusado. Motivo: ${justification || 'Documento não atendeu aos critérios'}.`,
        target_view: 'dp',
        read: false,
      });

      setRejectingCert(null);
      setRejectReason('');
      alert(`Atestado médico ${newStatus === 'homologado' ? 'homologado com sucesso' : 'recusado'}.`);
    } catch (err: any) {
      console.error('Erro ao processar atestado:', err);
      alert('Erro ao processar atestado: ' + err.message);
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
        .select('*, employee:employees!employee_id(*)')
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
            Gestão de férias, holerites digitais, controle de EPIs, atestados médicos e conformidade trabalhista.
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

          {activeTab === 'holerites' && canManageDP && (
            <button
              onClick={() => {
                setPayEmpId(employees[0]?.id || '');
                setPayNetAmount('');
                setPayGrossAmount('');
                setPayDeductions('');
                setPayFile(null);
                setShowUploadPayslipModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl font-medium shadow-lg shadow-purple-600/30 transition-all text-sm"
            >
              <Upload className="w-4 h-4" />
              Publicar Holerite (PDF Contabilidade)
            </button>
          )}

          {activeTab === 'epis' && canManageEpi && (
            <button
              onClick={() => {
                setEpiEmpId(employees[0]?.id || '');
                setEpiItem('');
                setEpiCa('');
                setEpiQty(1);
                setEpiDeliveryDate(new Date().toISOString().slice(0, 10));
                setEpiReturnDate('');
                setEpiNotes('');
                setShowNewEpiModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl font-medium shadow-lg shadow-teal-600/30 transition-all text-sm"
            >
              <Plus className="w-4 h-4" />
              Registrar Entrega de EPI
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
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto no-scrollbar flex-nowrap">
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
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-xs font-extrabold shadow-sm">
                {vacations.filter((v) => v.status === 'pendente').length}
              </span>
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
          {payslips.filter((p) => !p.read_at && p.employee_id === currentEmployee?.id).length > 0 && (
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-xs font-extrabold shadow-sm">
                {payslips.filter((p) => !p.read_at && p.employee_id === currentEmployee?.id).length}
              </span>
            </span>
          )}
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
          {epis.filter((e) => !e.signature_url && e.employee_id === currentEmployee?.id).length > 0 && (
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-xs font-extrabold shadow-sm">
                {epis.filter((e) => !e.signature_url && e.employee_id === currentEmployee?.id).length}
              </span>
            </span>
          )}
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
            <span className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
              <span className="px-1.5 py-0.2 rounded-full bg-red-500 text-white text-xs font-extrabold shadow-sm">
                {certificates.filter((c) => c.status === 'pendente').length}
              </span>
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('espelho')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === 'espelho'
              ? 'bg-amber-500/10 text-amber-300 border border-amber-500/40 shadow-md'
              : 'text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]'
          }`}
        >
          <Lock className="w-4 h-4 text-amber-400" />
          <span>Espelho & Banco de Horas</span>
          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
            Standby (API)
          </span>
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

      {/* TAB: HOLERITES DIGITAIS (PDF CONTABILIDADE COM CPF + RAZÃO SOCIAL) */}
      {activeTab === 'holerites' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Summary KPIs */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Total de Holerites</span>
              <p className="text-xl font-bold text-white mt-1">{payslips.length}</p>
              <span className="text-xs text-purple-400 mt-1 block">Recibos vinculados no sistema</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Confirmações de Leitura</span>
              <p className="text-xl font-bold text-emerald-400 mt-1">
                {payslips.filter((p) => p.read_at).length}
              </p>
              <span className="text-xs text-slate-400 mt-1 block">Colaboradores que já visualizaram</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Pendentes de Acesso</span>
              <p className="text-xl font-bold text-amber-400 mt-1">
                {payslips.filter((p) => !p.read_at).length}
              </p>
              <span className="text-xs text-slate-400 mt-1 block">Aguardando confirmação de recebimento</span>
            </div>
          </div>

          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#172545]/80 pb-4">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-purple-400" />
                  Holerites & Contracheques Digitais
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Recibos da contabilidade vinculados por <strong>CPF</strong> e <strong>Razão Social de Contratação</strong>
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={payslipSearch}
                    onChange={(e) => setPayslipSearch(e.target.value)}
                    placeholder="Buscar por colaborador, CPF..."
                    className="pl-8 pr-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-purple-500 w-48 sm:w-56"
                  />
                </div>

                {/* Filter Month */}
                <input
                  type="month"
                  value={payslipMonthFilter}
                  onChange={(e) => setPayslipMonthFilter(e.target.value)}
                  className="px-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                />

                {payslipMonthFilter && (
                  <button
                    onClick={() => setPayslipMonthFilter('')}
                    className="text-xs text-slate-400 hover:text-white"
                  >
                    Limpar
                  </button>
                )}

                {canManageDP && (
                  <button
                    onClick={() => {
                      setPayEmpId(employees[0]?.id || '');
                      setPayNetAmount('');
                      setPayGrossAmount('');
                      setPayDeductions('');
                      setPayFile(null);
                      setShowUploadPayslipModal(true);
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-purple-600/30 flex items-center gap-1.5 transition-all"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Publicar PDF da Contabilidade
                  </button>
                )}
              </div>
            </div>

            {payslips.filter((p) => {
              const matchMonth = !payslipMonthFilter || p.reference_month === payslipMonthFilter;
              const q = payslipSearch.toLowerCase().trim();
              const empName = p.employee?.name?.toLowerCase() || '';
              const empCpf = (p.employee_cpf || cpfOf(p.employee_id) || '').toLowerCase();
              const companyName = (p.company_legal_name || p.employee?.legal_company_name || p.employee?.company?.name || '').toLowerCase();
              const matchSearch = !q || empName.includes(q) || empCpf.includes(q) || companyName.includes(q) || p.reference_month.includes(q);
              return matchMonth && matchSearch;
            }).length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm space-y-2">
                <Receipt className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="font-semibold text-slate-300">Nenhum holerite encontrado com os filtros atuais.</p>
                <p className="text-xs text-slate-500">
                  {canManageDP ? 'Clique em "Publicar PDF da Contabilidade" para carregar um novo arquivo.' : 'Os holerites publicados pela contabilidade aparecerão aqui.'}
                </p>
              </div>
            ) : (
              <div className="grid gap-3">
                {payslips.filter((p) => {
                  const matchMonth = !payslipMonthFilter || p.reference_month === payslipMonthFilter;
                  const q = payslipSearch.toLowerCase().trim();
                  const empName = p.employee?.name?.toLowerCase() || '';
                  const empCpf = (p.employee_cpf || cpfOf(p.employee_id) || '').toLowerCase();
                  const companyName = (p.company_legal_name || p.employee?.legal_company_name || p.employee?.company?.name || '').toLowerCase();
                  const matchSearch = !q || empName.includes(q) || empCpf.includes(q) || companyName.includes(q) || p.reference_month.includes(q);
                  return matchMonth && matchSearch;
                }).map((p) => {
                  const targetEmp = p.employee || employees.find((e) => e.id === p.employee_id);
                  const cpfDisplay = p.employee_cpf || cpfOf(targetEmp?.id) || 'CPF não informado';
                  const legalCompany = p.company_legal_name || targetEmp?.legal_company_name || targetEmp?.company?.legal_name || targetEmp?.company?.name || 'Órbita Comércio';
                  const payslipLabelMap: Record<string, string> = {
                    mensal: 'Folha Mensal',
                    adiantamento: 'Adiantamento (40%)',
                    decimo_terceiro: '13º Salário',
                    ferias: 'Recibo de Férias',
                    irpf: 'Informe de Rendimentos IRPF',
                  };

                  return (
                    <div
                      key={p.id}
                      className="p-4 sm:p-5 bg-[#070d1e] border border-[#1e2d54] hover:border-purple-500/40 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all shadow-md group"
                    >
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div className="p-3 bg-purple-500/10 rounded-2xl text-purple-400 border border-purple-500/20 shrink-0">
                          <Receipt className="w-6 h-6" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-white text-sm sm:text-base truncate">
                              {targetEmp?.name || 'Colaborador'}
                            </h4>
                            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/30 text-[10px] font-bold uppercase tracking-wider">
                              {payslipLabelMap[p.payslip_type] || p.payslip_type}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-mono font-bold">
                              {p.reference_month}
                            </span>
                          </div>

                          {/* CPF + Razao Social */}
                          <div className="flex items-center gap-3 flex-wrap text-xs text-slate-400">
                            <span className="font-mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-800/40 font-semibold">
                              CPF: {cpfDisplay}
                            </span>
                            <span className="text-indigo-300 bg-indigo-950/40 px-2 py-0.5 rounded-md border border-indigo-800/40 flex items-center gap-1">
                              <Building2 className="w-3 h-3" />
                              Contrato: {legalCompany}
                            </span>
                          </div>

                          {/* Financial numbers */}
                          <div className="flex items-center gap-4 text-xs pt-1 flex-wrap">
                            {p.gross_amount && (
                              <span className="text-slate-400">
                                Proventos: <strong className="text-slate-200">R$ {p.gross_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                              </span>
                            )}
                            {p.deductions_amount && (
                              <span className="text-slate-400">
                                Descontos: <strong className="text-red-400">-R$ {p.deductions_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
                              </span>
                            )}
                            {p.net_amount && (
                              <span className="text-emerald-400 font-bold font-mono text-sm">
                                Líquido a Receber: R$ {p.net_amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                        {p.read_at ? (
                          <div className="text-right">
                            <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-semibold flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              Confirmado em {new Date(p.read_at).toLocaleDateString('pt-BR')} às {new Date(p.read_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ) : (
                          <span className="px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[11px] font-semibold">
                            ⏳ Aguardando confirmação
                          </span>
                        )}

                        <a
                          href={p.file_url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => handleMarkPayslipRead(p.id)}
                          className="px-4 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-purple-600/30 flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Baixar PDF</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: CONTROLE DE EPIS & FICHAS DE ENTREGA (NR-06 MTE) */}
      {activeTab === 'epis' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Summary KPIs */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Total de EPIs Entregues</span>
              <p className="text-xl font-bold text-white mt-1">{epis.length}</p>
              <span className="text-xs text-teal-400 mt-1 block">Equipamentos registrados</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 uppercase font-semibold">Pendentes de Assinatura</span>
                {epis.filter((e) => !e.signature_url).length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold animate-pulse">
                    Atenção
                  </span>
                )}
              </div>
              <p className="text-xl font-bold text-amber-400 mt-1">
                {epis.filter((e) => !e.signature_url).length}
              </p>
              <span className="text-xs text-slate-400 mt-1 block">Aguardando assinatura digital</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Conformidade NR-06</span>
              <p className="text-xl font-bold text-emerald-400 mt-1">
                {epis.length > 0 ? Math.round((epis.filter((e) => e.signature_url).length / epis.length) * 100) : 100}%
              </p>
              <span className="text-xs text-slate-400 mt-1 block">
                {epis.filter((e) => e.signature_url).length} termos assinados
              </span>
            </div>
          </div>

          {/* Action and Filter Card */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#172545]/80 pb-4">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <Shield className="w-5 h-5 text-teal-400" />
                  Controle de EPIs & Fichas de Entrega
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Atribuição de itens de segurança e emissão de termos com assinatura digital (NR-06)
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={epiSearch}
                    onChange={(e) => setEpiSearch(e.target.value)}
                    placeholder="Buscar EPI, CA, Colaborador..."
                    className="pl-8 pr-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-teal-500 w-48 sm:w-56"
                  />
                </div>

                {/* Filter by Employee if manager/DP */}
                {canManageEpi && (
                  <select
                    value={epiEmployeeFilter}
                    onChange={(e) => setEpiEmployeeFilter(e.target.value)}
                    className="px-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-teal-500 max-w-[180px]"
                  >
                    <option value="">Todos colaboradores</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </select>
                )}

                {canManageEpi && (
                  <button
                    onClick={() => {
                      setEpiEmpId(employees[0]?.id || '');
                      setEpiItem('');
                      setEpiCa('');
                      setEpiQty(1);
                      setEpiDeliveryDate(new Date().toISOString().slice(0, 10));
                      setEpiReturnDate('');
                      setEpiNotes('');
                      setShowNewEpiModal(true);
                    }}
                    className="px-4 py-2 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-teal-600/30 flex items-center gap-1.5 transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Registrar Entrega de EPI
                  </button>
                )}
              </div>
            </div>

            {/* Sub-tabs: Todos / Pendentes de Assinatura / Assinados */}
            <div className="flex items-center gap-2 border-b border-[#172545]/60 pb-3 flex-wrap">
              <button
                onClick={() => setEpiFilterTab('todos')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  epiFilterTab === 'todos'
                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#070d1e]'
                }`}
              >
                <span>Todos</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] font-mono font-bold">
                  {epis.length}
                </span>
              </button>

              <button
                onClick={() => setEpiFilterTab('pendentes')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  epiFilterTab === 'pendentes'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#070d1e]'
                }`}
              >
                <span>⚠️ Pendentes de Assinatura</span>
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono font-bold">
                  {epis.filter((e) => !e.signature_url).length}
                </span>
              </button>

              <button
                onClick={() => setEpiFilterTab('assinados')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  epiFilterTab === 'assinados'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#070d1e]'
                }`}
              >
                <span>✓ Termos Assinados</span>
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold">
                  {epis.filter((e) => e.signature_url).length}
                </span>
              </button>
            </div>

            {/* List */}
            {epis.filter((e) => {
              if (epiFilterTab === 'pendentes' && e.signature_url) return false;
              if (epiFilterTab === 'assinados' && !e.signature_url) return false;
              if (epiEmployeeFilter && e.employee_id !== epiEmployeeFilter) return false;

              const q = epiSearch.toLowerCase().trim();
              if (!q) return true;

              const targetEmp = e.employee || employees.find((emp) => emp.id === e.employee_id);
              const empName = (targetEmp?.name || '').toLowerCase();
              const empCpf = (cpfOf(targetEmp?.id) || '').toLowerCase();
              const itemName = (e.item_name || '').toLowerCase();
              const caNum = (e.ca_number || '').toLowerCase();
              return empName.includes(q) || empCpf.includes(q) || itemName.includes(q) || caNum.includes(q);
            }).length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm space-y-2">
                <Shield className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="font-semibold text-slate-300">Nenhum registro de EPI encontrado.</p>
                <p className="text-xs text-slate-500">
                  {canManageEpi
                    ? 'Clique em "Registrar Entrega de EPI" para atribuir itens de segurança aos colaboradores.'
                    : 'Os EPIs entregues e termos de assinatura aparecerão aqui.'}
                </p>
              </div>
            ) : (
              <div className="grid gap-3.5">
                {epis.filter((e) => {
                  if (epiFilterTab === 'pendentes' && e.signature_url) return false;
                  if (epiFilterTab === 'assinados' && !e.signature_url) return false;
                  if (epiEmployeeFilter && e.employee_id !== epiEmployeeFilter) return false;

                  const q = epiSearch.toLowerCase().trim();
                  if (!q) return true;

                  const targetEmp = e.employee || employees.find((emp) => emp.id === e.employee_id);
                  const empName = (targetEmp?.name || '').toLowerCase();
                  const empCpf = (cpfOf(targetEmp?.id) || '').toLowerCase();
                  const itemName = (e.item_name || '').toLowerCase();
                  const caNum = (e.ca_number || '').toLowerCase();
                  return empName.includes(q) || empCpf.includes(q) || itemName.includes(q) || caNum.includes(q);
                }).map((e) => {
                  const targetEmp = e.employee || employees.find((emp) => emp.id === e.employee_id);
                  const isRecipient = currentEmployee?.id === e.employee_id;
                  const isSigned = Boolean(e.signature_url);

                  return (
                    <div
                      key={e.id}
                      className={`p-4 sm:p-5 bg-[#070d1e] border rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all shadow-md ${
                        !isSigned && isRecipient
                          ? 'border-amber-500/60 bg-amber-950/10 shadow-amber-500/5'
                          : 'border-[#1e2d54] hover:border-teal-500/40'
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div className={`p-3 rounded-2xl shrink-0 border ${
                          isSigned
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        }`}>
                          <Shield className="w-6 h-6" />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-white text-sm sm:text-base">
                              {e.item_name}
                            </h4>
                            <span className="px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-300 border border-teal-500/30 text-[10px] font-bold">
                              Qtd: {e.quantity}
                            </span>
                            {e.ca_number && (
                              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700 text-[10px] font-mono font-bold">
                                CA: {e.ca_number}
                              </span>
                            )}
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              e.status === 'em_uso'
                                ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                : e.status === 'devolvido'
                                ? 'bg-slate-700 text-slate-300'
                                : 'bg-red-500/10 text-red-400'
                            }`}>
                              {e.status === 'em_uso' ? 'Em Uso' : e.status === 'devolvido' ? 'Devolvido' : e.status}
                            </span>
                          </div>

                          {/* Colaborador Destinatário e Detalhes */}
                          <div className="flex items-center gap-3 flex-wrap text-xs text-slate-400">
                            <span className="text-slate-200 font-semibold flex items-center gap-1">
                              <User className="w-3.5 h-3.5 text-teal-400" />
                              {targetEmp?.name || 'Colaborador'}
                            </span>
                            <span className="font-mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-800/40">
                              CPF: {cpfOf(targetEmp?.id) || 'Não cadastrado'}
                            </span>
                            <span className="text-indigo-300 flex items-center gap-1">
                              <Building2 className="w-3 h-3" />
                              {targetEmp?.legal_company_name || targetEmp?.company?.legal_name || targetEmp?.company?.name || 'Órbita'}
                            </span>
                          </div>

                          {/* Datas & Observações */}
                          <div className="flex items-center gap-3 text-xs text-slate-400 pt-0.5 flex-wrap">
                            <span>
                              Entrega: <strong className="text-slate-300">{new Date(e.delivery_date + 'T00:00:00').toLocaleDateString('pt-BR')}</strong>
                            </span>
                            {e.return_date && (
                              <span>
                                • Validade / Troca: <strong className="text-slate-300">{new Date(e.return_date + 'T00:00:00').toLocaleDateString('pt-BR')}</strong>
                              </span>
                            )}
                            {e.notes && (
                              <span className="text-slate-500 italic">
                                • Obs: "{e.notes}"
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Action buttons */}
                      <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center flex-wrap">
                        {isSigned ? (
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-semibold flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" />
                                Assinado em {new Date(e.signed_at || e.created_at).toLocaleDateString('pt-BR')}
                              </span>
                            </div>

                            <button
                              onClick={() => setViewingTermEpi(e)}
                              className="px-3.5 py-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-teal-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Visualizar Termo Digital
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            {isRecipient ? (
                              <button
                                onClick={() => { setEpiTermsAccepted(false); setSigningEpi(e); }}
                                className="px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-teal-600/30 flex items-center gap-1.5 transition-all animate-pulse"
                              >
                                <PenLine className="w-4 h-4" />
                                ✍️ Assinar Recebimento de EPI
                              </button>
                            ) : (
                              <div className="flex items-center gap-2">
                                <span className="px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[11px] font-semibold">
                                  ⏳ Aguardando assinatura
                                </span>
                                {canManageEpi && (
                                  <button
                                    onClick={() => handleSendEpiReminder(e)}
                                    title="Enviar notificação de lembrete"
                                    className="p-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-amber-400 rounded-xl text-xs font-semibold flex items-center gap-1 transition-all"
                                  >
                                    <Bell className="w-3.5 h-3.5" />
                                    Lembrar
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Baixa / Devolução de EPI (para gestores) */}
                        {canManageEpi && e.status === 'em_uso' && (
                          <button
                            onClick={() => {
                              if (confirm(`Confirmar devolução do EPI "${e.item_name}"?`)) {
                                handleUpdateEpiStatus(e.id, 'devolvido');
                              }
                            }}
                            className="px-2.5 py-2 text-slate-400 hover:text-slate-200 bg-[#070d1e] hover:bg-[#0b1428] border border-[#1e2d54] rounded-xl text-[11px] font-medium transition-all"
                            title="Registrar devolução do equipamento"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: ESPELHO DE PONTO (STANDBY / API) */}
      {activeTab === 'espelho' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="bg-gradient-to-br from-[#0b1428] via-[#101b33] to-[#070d1e] rounded-3xl border border-amber-500/30 p-8 sm:p-12 shadow-2xl text-center space-y-6 max-w-3xl mx-auto">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center mx-auto text-amber-400 shadow-lg shadow-amber-500/10">
              <Lock className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                🔒 Módulo em Standby — Integração via API
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-3">
                Espelho de Ponto & Banco de Horas
              </h2>
              <p className="text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
                Este módulo está temporariamente em modo de espera enquanto preparamos a sincronização automática e direta via API com o sistema de relógio de ponto eletrônico homologado.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-4 text-left pt-2">
              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-2">
                <span className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
                  <CalendarCheck className="w-4 h-4" /> Sincronização API
                </span>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Importação instantânea das marcações de ponto registradas nos relógios físicos das unidades.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-2">
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
                  <Shield className="w-4 h-4" /> Portaria 671 MTE
                </span>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Conformidade legal e auditoria digital de marcações de jornada de trabalho e intervalos.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#070d1e] border border-[#1e2d54] space-y-2">
                <span className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4" /> Banco de Horas
                </span>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Cálculo automático de saldo positivo/negativo e compensação de jornadas.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#172545]/60 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Status: Aguardando integração de endpoint e credenciais de API do relógio de ponto.</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ATESTADOS MÉDICOS & AFASTAMENTOS (RH & GESTOR DA LOJA) */}
      {activeTab === 'atestados' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Summary KPIs */}
          <div className="grid sm:grid-cols-4 gap-4">
            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Total de Atestados</span>
              <p className="text-xl font-bold text-white mt-1">{certificates.length}</p>
              <span className="text-xs text-emerald-400 mt-1 block">Atestados registrados</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400 uppercase font-semibold">Pendentes de Análise</span>
                {certificates.filter((c) => c.status === 'pendente').length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold animate-pulse">
                    Avaliação
                  </span>
                )}
              </div>
              <p className="text-xl font-bold text-amber-400 mt-1">
                {certificates.filter((c) => c.status === 'pendente').length}
              </p>
              <span className="text-xs text-slate-400 mt-1 block">Aguardando homologação</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Homologados</span>
              <p className="text-xl font-bold text-emerald-400 mt-1">
                {certificates.filter((c) => c.status === 'homologado').length}
              </p>
              <span className="text-xs text-slate-400 mt-1 block">Atestados aceitos & abonados</span>
            </div>

            <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 shadow-lg">
              <span className="text-xs text-slate-400 uppercase font-semibold">Dias de Afastamento</span>
              <p className="text-xl font-bold text-teal-400 mt-1">
                {certificates.filter((c) => c.status === 'homologado').reduce((acc, c) => acc + (c.days_off || 0), 0)} dias
              </p>
              <span className="text-xs text-slate-400 mt-1 block">Total homologado</span>
            </div>
          </div>

          {/* Action and Filter Card */}
          <div className="bg-[#0b1428] rounded-2xl border border-[#172545] p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#172545]/80 pb-4">
              <div>
                <h3 className="font-bold text-white text-base flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-emerald-400" />
                  Atestados Médicos & Afastamentos
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Visibilidade para <strong>RH</strong> e <strong>Gerente da Loja</strong> do colaborador
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={certSearch}
                    onChange={(e) => setCertSearch(e.target.value)}
                    placeholder="Buscar colaborador, CPF, CID, Médico..."
                    className="pl-8 pr-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 w-48 sm:w-60"
                  />
                </div>

                {/* Filter by store for RH/Admin */}
                {canManageDP && (
                  <select
                    value={certStoreFilter}
                    onChange={(e) => setCertStoreFilter(e.target.value)}
                    className="px-3 py-1.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-200 focus:outline-none focus:border-emerald-500 max-w-[180px]"
                  >
                    <option value="">Todas as Lojas</option>
                    {Array.from(
                      new Set(
                        employees
                          .map((e) => e.company?.name || e.legal_company_name)
                          .filter(Boolean)
                      )
                    ).map((storeName) => (
                      <option key={storeName} value={storeName as string}>
                        {storeName}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  onClick={() => setShowNewCertModal(true)}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/30 flex items-center gap-1.5 transition-all"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Enviar Atestado Médico
                </button>
              </div>
            </div>

            {/* Sub-tabs: Todos / Pendentes / Homologados / Recusados */}
            <div className="flex items-center gap-2 border-b border-[#172545]/60 pb-3 flex-wrap">
              <button
                onClick={() => setCertFilterTab('todos')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  certFilterTab === 'todos'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#070d1e]'
                }`}
              >
                <span>Todos</span>
                <span className="px-1.5 py-0.2 rounded-full bg-slate-800 text-[10px] font-mono font-bold">
                  {certificates.length}
                </span>
              </button>

              <button
                onClick={() => setCertFilterTab('pendentes')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  certFilterTab === 'pendentes'
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#070d1e]'
                }`}
              >
                <span>⏳ Pendentes</span>
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono font-bold">
                  {certificates.filter((c) => c.status === 'pendente').length}
                </span>
              </button>

              <button
                onClick={() => setCertFilterTab('homologados')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  certFilterTab === 'homologados'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#070d1e]'
                }`}
              >
                <span>✓ Homologados</span>
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold">
                  {certificates.filter((c) => c.status === 'homologado').length}
                </span>
              </button>

              <button
                onClick={() => setCertFilterTab('recusados')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                  certFilterTab === 'recusados'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#070d1e]'
                }`}
              >
                <span>❌ Recusados</span>
                <span className="px-1.5 py-0.2 rounded-full bg-red-500/20 text-red-300 text-[10px] font-mono font-bold">
                  {certificates.filter((c) => c.status === 'recusado').length}
                </span>
              </button>
            </div>

            {/* List */}
            {certificates.filter((cert) => {
              if (certFilterTab === 'pendentes' && cert.status !== 'pendente') return false;
              if (certFilterTab === 'homologados' && cert.status !== 'homologado') return false;
              if (certFilterTab === 'recusados' && cert.status !== 'recusado') return false;

              const targetEmp = cert.employee || employees.find((emp) => emp.id === cert.employee_id);
              const storeName = targetEmp?.company?.name || targetEmp?.legal_company_name || '';
              if (certStoreFilter && storeName !== certStoreFilter) return false;

              const q = certSearch.toLowerCase().trim();
              if (!q) return true;

              const empName = (targetEmp?.name || '').toLowerCase();
              const empCpf = (cpfOf(targetEmp?.id) || '').toLowerCase();
              const cid = (cert.cid || '').toLowerCase();
              const docName = (cert.doctor_name || '').toLowerCase();
              const crm = (cert.doctor_crm || '').toLowerCase();
              return empName.includes(q) || empCpf.includes(q) || cid.includes(q) || docName.includes(q) || crm.includes(q);
            }).length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-sm space-y-2">
                <FileCheck2 className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="font-semibold text-slate-300">Nenhum atestado médico encontrado.</p>
                <p className="text-xs text-slate-500">
                  {canManageDP || isStoreManager
                    ? 'Os atestados enviados pelos colaboradores da sua loja ou do DP aparecerão aqui para homologação.'
                    : 'Clique em "Enviar Atestado Médico" para submeter uma declaração ou atestado.'}
                </p>
              </div>
            ) : (
              <div className="grid gap-3.5">
                {certificates.filter((cert) => {
                  if (certFilterTab === 'pendentes' && cert.status !== 'pendente') return false;
                  if (certFilterTab === 'homologados' && cert.status !== 'homologado') return false;
                  if (certFilterTab === 'recusados' && cert.status !== 'recusado') return false;

                  const targetEmp = cert.employee || employees.find((emp) => emp.id === cert.employee_id);
                  const storeName = targetEmp?.company?.name || targetEmp?.legal_company_name || '';
                  if (certStoreFilter && storeName !== certStoreFilter) return false;

                  const q = certSearch.toLowerCase().trim();
                  if (!q) return true;

                  const empName = (targetEmp?.name || '').toLowerCase();
                  const empCpf = (cpfOf(targetEmp?.id) || '').toLowerCase();
                  const cid = (cert.cid || '').toLowerCase();
                  const docName = (cert.doctor_name || '').toLowerCase();
                  const crm = (cert.doctor_crm || '').toLowerCase();
                  return empName.includes(q) || empCpf.includes(q) || cid.includes(q) || docName.includes(q) || crm.includes(q);
                }).map((cert) => {
                  const targetEmp = cert.employee || employees.find((emp) => emp.id === cert.employee_id);
                  const canEvaluateThisCert =
                    canManageDP ||
                    (isStoreManager &&
                      targetEmp?.company_id === currentEmployee?.company_id &&
                      cert.employee_id !== currentEmployee?.id);

                  const startDateObj = new Date(cert.start_date + 'T00:00:00');
                  const endDateObj = new Date(startDateObj);
                  endDateObj.setDate(startDateObj.getDate() + (cert.days_off - 1));

                  return (
                    <div
                      key={cert.id}
                      className={`p-4 sm:p-5 bg-[#070d1e] border rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all shadow-md ${
                        cert.status === 'pendente'
                          ? 'border-amber-500/40 hover:border-amber-500/60'
                          : cert.status === 'homologado'
                          ? 'border-[#1e2d54] hover:border-emerald-500/40'
                          : 'border-red-500/30'
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div className={`p-3 rounded-2xl shrink-0 border ${
                          cert.status === 'homologado'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : cert.status === 'recusado'
                            ? 'bg-red-500/10 text-red-400 border-red-500/20'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        }`}>
                          <FileCheck2 className="w-6 h-6" />
                        </div>

                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-white text-sm sm:text-base">
                              {targetEmp?.name || 'Colaborador'}
                            </h4>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700 text-[10px] font-bold">
                              {cert.days_off} dia(s) de afastamento
                            </span>
                            {cert.cid && (
                              <span className="px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/30 text-[10px] font-mono font-bold">
                                CID: {cert.cid}
                              </span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              cert.status === 'homologado'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : cert.status === 'recusado'
                                ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}>
                              {cert.status === 'homologado' ? 'Homologado' : cert.status === 'recusado' ? 'Recusado' : 'Pendente'}
                            </span>
                          </div>

                          {/* Identification: CPF & Store */}
                          <div className="flex items-center gap-3 flex-wrap text-xs text-slate-400">
                            <span className="font-mono text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-800/40 font-semibold">
                              CPF: {cpfOf(targetEmp?.id) || 'Não informado'}
                            </span>
                            <span className="text-indigo-300 flex items-center gap-1">
                              <Building2 className="w-3 h-3" />
                              Loja: {targetEmp?.company?.name || targetEmp?.legal_company_name || 'Órbita'}
                            </span>
                            <span className="text-slate-400">
                              Cargo: {targetEmp?.position || 'Geral'}
                            </span>
                          </div>

                          {/* Dates & Doctor info */}
                          <div className="flex items-center gap-3 text-xs text-slate-400 pt-0.5 flex-wrap">
                            <span>
                              Período: <strong className="text-slate-200">{startDateObj.toLocaleDateString('pt-BR')}</strong> até <strong className="text-slate-200">{endDateObj.toLocaleDateString('pt-BR')}</strong>
                            </span>
                            {(cert.doctor_name || cert.doctor_crm) && (
                              <span>
                                • Emitente: <strong className="text-slate-300">{cert.doctor_name || 'Médico'}</strong> {cert.doctor_crm ? `(CRM: ${cert.doctor_crm})` : ''}
                              </span>
                            )}
                            {cert.notes && (
                              <span className="text-amber-300/90 italic">
                                • Observação: "{cert.notes}"
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right Action buttons */}
                      <div className="flex items-center gap-2.5 shrink-0 self-end md:self-center flex-wrap">
                        {cert.file_url && (
                          <button
                            onClick={() => setViewingCertFile(cert)}
                            className="px-3.5 py-2 bg-[#0b1428] hover:bg-[#121f3f] border border-[#1e2d54] text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Ver Documento
                          </button>
                        )}

                        {cert.status === 'pendente' && canEvaluateThisCert ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => {
                                setRejectingCert(cert);
                                setRejectReason('');
                              }}
                              className="px-3 py-2 bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-300 rounded-xl text-xs font-semibold transition-all"
                            >
                              Recusar
                            </button>
                            <button
                              onClick={() => handleApproveCertificate(cert, 'homologado')}
                              className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/30 flex items-center gap-1.5 transition-all"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Homologar
                            </button>
                          </div>
                        ) : cert.status === 'homologado' ? (
                          <span className="px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-semibold flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            Homologado por {cert.reviewer?.name || 'Gestor'}
                          </span>
                        ) : cert.status === 'recusado' ? (
                          <span className="px-2.5 py-1 rounded-xl bg-red-500/10 text-red-400 border border-red-500/20 text-[11px] font-semibold">
                            Recusado
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-xl bg-amber-500/10 text-amber-300 border border-amber-500/20 text-[11px] font-semibold">
                            ⏳ Aguardando Homologação
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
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

      {/* MODAL: ASSINATURA DE TERMO DE EPI (NR-06 MTE) */}
      {signingEpi && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl space-y-5 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Termo de Recebimento de EPI</h3>
                  <p className="text-xs text-slate-400">Assinatura digital e termo de responsabilidade (NR-06)</p>
                </div>
              </div>
              <button onClick={() => setSigningEpi(null)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* EPI Details summary */}
            <div className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-sm">{signingEpi.item_name}</span>
                <span className="px-2 py-0.5 rounded-md bg-teal-500/10 text-teal-300 border border-teal-500/30 font-bold">
                  Qtd: {signingEpi.quantity}
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-400 flex-wrap">
                <span>CA: <strong className="text-slate-200">{signingEpi.ca_number || 'Conforme Norma MTE'}</strong></span>
                <span>• Data da Entrega: <strong className="text-slate-200">{new Date(signingEpi.delivery_date + 'T00:00:00').toLocaleDateString('pt-BR')}</strong></span>
              </div>
            </div>

            {/* Legal text */}
            <div className="p-4 bg-[#070d1e]/70 border border-[#1e2d54]/80 rounded-2xl text-[11px] text-slate-300 space-y-2 leading-relaxed max-h-36 overflow-y-auto">
              <p className="font-bold text-slate-100 flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-teal-400" />
                Declaração de Recebimento e Compromisso (Art. 158 da CLT / NR-06 MTE):
              </p>
              <p>
                Declaro ter recebido da empresa o Equipamento de Proteção Individual (EPI) acima discriminado, novo e em perfeitas condições de uso e funcionamento. Comprometo-me a:
              </p>
              <ul className="list-disc pl-4 space-y-1 text-slate-400">
                <li>Utilizá-lo estritamente durante a realização das minhas atividades funcionais;</li>
                <li>Zelar por sua guarda, conservação e limpeza simples;</li>
                <li>Comunicar imediatamente qualquer alteração, dano ou desgaste que o torne impróprio;</li>
                <li>Devolver o equipamento quando da rescisão do contrato de trabalho ou substituição.</li>
              </ul>
              <p className="text-slate-500">A empresa permanece responsável pelo fornecimento gratuito, higienização técnica, manutenção e substituição conforme a NR-06.</p>
            </div>

            <label className="flex items-start gap-2 rounded-xl border border-[#1e2d54] p-3 text-xs text-slate-200 cursor-pointer">
              <input type="checkbox" checked={epiTermsAccepted} onChange={(event) => setEpiTermsAccepted(event.target.checked)} className="mt-0.5" />
              <span>Li e declaro ciência das responsabilidades acima e do uso correto do EPI.</span>
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">
                Desenhe sua assinatura digital abaixo: <span className="text-teal-400">*</span>
              </label>
              <div className="bg-[#070d1e] p-3 rounded-2xl border border-[#1e2d54]">
                <SignaturePad
                  onSave={handleSignEpi}
                  onCancel={() => setSigningEpi(null)}
                  initialName={currentEmployee?.name}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR ENTREGA DE EPI (RH / GERENTE / ADMIN / DP) */}
      {showNewEpiModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-xl p-6 sm:p-8 shadow-2xl space-y-5 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Registrar Entrega de EPI / Equipamento</h3>
                  <p className="text-xs text-slate-400">Atribua itens ao colaborador para emissão do termo digital</p>
                </div>
              </div>
              <button onClick={() => setShowNewEpiModal(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEpi} className="space-y-4">
              {/* Colaborador Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Colaborador Destinatário <span className="text-red-400">*</span>
                </label>
                <select
                  required
                  value={epiEmpId}
                  onChange={(e) => setEpiEmpId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-teal-500"
                >
                  <option value="">Selecione o colaborador...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} {cpfOf(emp.id) ? `(CPF: ${cpfOf(emp.id)})` : ''} • {emp.position || 'Geral'} • {emp.legal_company_name || emp.company?.name || 'Órbita'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Quick suggestions */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-400 mb-1.5">
                  Sugestões Rápidas de Equipamentos:
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { label: '🥾 Bota c/ Bico de Aço', name: 'Bota de Segurança com Bico de Aço' },
                    { label: '🧤 Luva Nitrílica', name: 'Luva de Proteção Nitrílica' },
                    { label: '👓 Óculos UV', name: 'Óculos de Proteção com Proteção UV' },
                    { label: '🎧 Protetor Auricular', name: 'Protetor Auricular Tipo Concha' },
                    { label: '🦺 Colete Refletivo', name: 'Colete Refletivo Alta Visibilidade' },
                    { label: '⛑️ Capacete', name: 'Capacete de Segurança com Jugular' },
                    { label: '😷 Máscara PFF2', name: 'Máscara Respiratória PFF2' },
                    { label: '👕 Uniforme Completo', name: 'Conjunto de Uniforme Corporativo' },
                  ].map((sug) => (
                    <button
                      key={sug.label}
                      type="button"
                      onClick={() => setEpiItem(sug.name)}
                      className="px-2.5 py-1 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-[11px] text-slate-300 rounded-lg transition-all"
                    >
                      {sug.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Item Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Descrição do EPI / Equipamento <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Bota de Segurança com Bico de Aço Tam 42"
                  value={epiItem}
                  onChange={(e) => setEpiItem(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-teal-500"
                />
              </div>

              {/* CA & Quantity */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Nº do CA (Certificado MTE)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: CA 38.541"
                    value={epiCa}
                    onChange={(e) => setEpiCa(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 font-mono focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Quantidade <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={epiQty}
                    onChange={(e) => setEpiQty(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 font-mono focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Data da Entrega <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={epiDeliveryDate}
                    onChange={(e) => setEpiDeliveryDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Previsão de Troca / Validade (Opcional)
                  </label>
                  <input
                    type="date"
                    value={epiReturnDate}
                    onChange={(e) => setEpiReturnDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Observações / Especificações (Opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ex: Entregue novo par em substituição ao modelo desgastado."
                  value={epiNotes}
                  onChange={(e) => setEpiNotes(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-teal-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewEpiModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl hover:bg-[#121f3f] transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEpi}
                  className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-teal-600/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Shield className="w-4 h-4" />
                  {savingEpi ? 'Registrando...' : 'Registrar Entrega & Notificar Colaborador'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: VISUALIZADOR DE TERMO DIGITAL DE EPI (CERTIFICADO OFICIAL) */}
      {viewingTermEpi && (() => {
        const targetEmp = viewingTermEpi.employee || employees.find((emp) => emp.id === viewingTermEpi.employee_id);
        const cpfDisplay = cpfOf(targetEmp?.id) || 'Não cadastrado';
        const companyName = targetEmp?.legal_company_name || targetEmp?.company?.legal_name || targetEmp?.company?.name || 'Órbita Comércio e Serviços Ltda';

        return (
          <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl space-y-6 animate-scaleUp my-8">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[#172545] pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      Ficha Individual de Entrega de EPI
                    </h3>
                    <p className="text-xs text-slate-400">
                      Conforme Norma Regulamentadora NR-06 da Portaria 3.214/78 do MTE
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="px-3 py-1.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-teal-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Imprimir
                  </button>
                  <button
                    onClick={() => setViewingTermEpi(null)}
                    className="text-slate-400 hover:text-white p-1 rounded-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Company & Employee Identity Box */}
              <div className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px] font-semibold">Empresa Empregadora:</span>
                  <span className="font-bold text-white">{companyName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px] font-semibold">Colaborador:</span>
                  <span className="font-bold text-white">{targetEmp?.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px] font-semibold">Cargo / Função:</span>
                  <span className="text-slate-200">{targetEmp?.position || 'Colaborador'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px] font-semibold">CPF do Colaborador:</span>
                  <span className="font-mono font-bold text-emerald-400">{cpfDisplay}</span>
                </div>
              </div>

              {/* EPI Item Table */}
              <div className="border border-[#1e2d54] rounded-2xl overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-[#070d1e] text-slate-300 border-b border-[#1e2d54]">
                    <tr>
                      <th className="p-3 font-semibold">Item de EPI</th>
                      <th className="p-3 font-semibold">CA (MTE)</th>
                      <th className="p-3 font-semibold text-center">Qtd</th>
                      <th className="p-3 font-semibold">Data Entrega</th>
                      <th className="p-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1e2d54] text-slate-200">
                    <tr>
                      <td className="p-3 font-bold text-white">{viewingTermEpi.item_name}</td>
                      <td className="p-3 font-mono">{viewingTermEpi.ca_number || 'Conforme Norma'}</td>
                      <td className="p-3 text-center font-bold">{viewingTermEpi.quantity}</td>
                      <td className="p-3">{new Date(viewingTermEpi.delivery_date + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold">
                          Assinado Digitalmente
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Legal Declaration */}
              <div className="p-4 bg-[#070d1e]/50 border border-[#1e2d54] rounded-2xl text-[11px] text-slate-300 space-y-1.5 leading-relaxed">
                <p className="font-bold text-slate-100">Termo de Ciência e Compromisso:</p>
                <p>
                  "Declaro ter recebido os Equipamentos de Proteção Individual (EPI) acima relacionados, novos e em perfeitas condições de uso, comprometendo-me a utilizá-los nas minhas atividades funcionais, responsabilizando-me por sua guarda e conservação e comunicando qualquer dano, conforme disposto na NR-06 do Ministério do Trabalho e Emprego."
                </p>
              </div>

              {/* Signature Display & Audit Stamp */}
              <div className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-slate-400 block mb-1.5">
                    Assinatura Digital Auditada do Colaborador:
                  </span>
                  {viewingTermEpi.signature_url ? (
                    <div className="bg-white p-2 rounded-xl inline-block border border-slate-300">
                      <img
                        src={viewingTermEpi.signature_url}
                        alt="Assinatura Digital"
                        className="h-14 max-w-xs object-contain"
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-amber-400 font-semibold">Pendente de assinatura</span>
                  )}
                </div>

                <div className="text-right text-[11px] text-slate-400 space-y-1">
                  <p className="flex items-center gap-1.5 justify-end text-emerald-400 font-semibold">
                    <Check className="w-3.5 h-3.5" />
                    Autenticidade Verificada
                  </p>
                  <p>
                    Data/Hora da Assinatura:{' '}
                    <strong className="text-slate-200">
                      {new Date(viewingTermEpi.signed_at || viewingTermEpi.created_at).toLocaleDateString('pt-BR')} às{' '}
                      {new Date(viewingTermEpi.signed_at || viewingTermEpi.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </strong>
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono">
                    ID Registro: {viewingTermEpi.id}
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setViewingTermEpi(null)}
                  className="px-5 py-2.5 bg-[#070d1e] hover:bg-[#121f3f] text-slate-200 text-xs font-semibold rounded-xl transition-all"
                >
                  Fechar Visualizador
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: VISUALIZADOR DE ATESTADO MÉDICO (DOCUMENTO / ANEXO) */}
      {viewingCertFile && (() => {
        const targetEmp = viewingCertFile.employee || employees.find((emp) => emp.id === viewingCertFile.employee_id);
        const isPdf = viewingCertFile.file_url?.toLowerCase().includes('.pdf') || viewingCertFile.file_name?.toLowerCase().endsWith('.pdf');

        return (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-2xl p-6 shadow-2xl space-y-4 animate-scaleUp my-8">
              <div className="flex items-center justify-between border-b border-[#172545] pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <FileCheck2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Comprovante de Atestado Médico</h3>
                    <p className="text-xs text-slate-400">
                      Colaborador: <strong>{targetEmp?.name}</strong> • Loja: {targetEmp?.company?.name || targetEmp?.legal_company_name || 'Órbita'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {viewingCertFile.file_url && (
                    <a
                      href={viewingCertFile.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-[#070d1e] hover:bg-[#121f3f] border border-[#1e2d54] text-emerald-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Baixar Original
                    </a>
                  )}
                  <button
                    onClick={() => setViewingCertFile(null)}
                    className="text-slate-400 hover:text-white p-1 rounded-lg"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Details banner */}
              <div className="p-3.5 bg-[#070d1e] border border-[#1e2d54] rounded-2xl grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block text-[11px]">Início:</span>
                  <strong className="text-white">{new Date(viewingCertFile.start_date + 'T00:00:00').toLocaleDateString('pt-BR')}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Afastamento:</span>
                  <strong className="text-white">{viewingCertFile.days_off} dia(s)</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">CID:</span>
                  <strong className="text-purple-400">{viewingCertFile.cid || 'Não informado'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Médico / CRM:</span>
                  <strong className="text-slate-300 truncate block">{viewingCertFile.doctor_name || 'Dr(a)'} {viewingCertFile.doctor_crm ? `(${viewingCertFile.doctor_crm})` : ''}</strong>
                </div>
              </div>

              {/* Document Image or PDF */}
              <div className="p-3 bg-[#070d1e] border border-[#1e2d54] rounded-2xl max-h-[60vh] overflow-auto flex items-center justify-center">
                {viewingCertFile.file_url ? (
                  isPdf ? (
                    <div className="text-center p-8 space-y-3">
                      <FileText className="w-12 h-12 text-emerald-400 mx-auto" />
                      <p className="text-sm font-semibold text-slate-200">Documento PDF do Atestado</p>
                      <a
                        href={viewingCertFile.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold shadow-md shadow-emerald-600/30 hover:bg-emerald-500 transition-all"
                      >
                        <Eye className="w-4 h-4" />
                        Abrir PDF em Nova Aba
                      </a>
                    </div>
                  ) : (
                    <img
                      src={viewingCertFile.file_url}
                      alt="Atestado Médico"
                      className="max-h-[50vh] w-auto rounded-xl object-contain shadow-lg"
                    />
                  )
                ) : (
                  <p className="text-xs text-slate-400 p-8">Nenhum anexo digital disponível.</p>
                )}
              </div>

              <div className="flex justify-end pt-2 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setViewingCertFile(null)}
                  className="px-4 py-2 bg-[#070d1e] hover:bg-[#121f3f] text-slate-200 text-xs font-semibold rounded-xl transition-all"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL: RECUSAR ATESTADO MÉDICO COM JUSTIFICATIVA */}
      {rejectingCert && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-red-500/30 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-400" />
                Recusar Atestado Médico
              </h3>
              <button onClick={() => setRejectingCert(null)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Informe a justificativa da recusa para o colaborador <strong>{rejectingCert.employee?.name}</strong>:
            </p>

            <textarea
              required
              rows={3}
              placeholder="Ex: Documento ilegível / rasurado, data não condizente com a escala ou CRM não identificado..."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 focus:outline-none focus:border-red-500 resize-none"
            />

            <div className="flex justify-end gap-3 pt-2 border-t border-[#172545]">
              <button
                type="button"
                onClick={() => setRejectingCert(null)}
                className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => handleApproveCertificate(rejectingCert, 'recusado', rejectReason)}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-red-600/30 transition-all"
              >
                Confirmar Recusa
              </button>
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
      {/* MODAL: PUBLICAR HOLERITE (PDF CONTABILIDADE COM CPF + RAZÃO SOCIAL) */}
      {showUploadPayslipModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl w-full max-w-xl p-6 sm:p-8 shadow-2xl space-y-5 animate-scaleUp my-8">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Publicar Holerite Digital (PDF Contabilidade)</h3>
                  <p className="text-xs text-slate-400">Vincule o PDF da contabilidade ao colaborador por CPF e Razão Social</p>
                </div>
              </div>
              <button
                onClick={() => setShowUploadPayslipModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadPayslip} className="space-y-4">
              {/* Colaborador Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Colaborador Destinatário <span className="text-red-400">*</span>
                </label>
                <select
                  required
                  value={payEmpId}
                  onChange={(e) => setPayEmpId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500"
                >
                  <option value="">Selecione o colaborador...</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} {cpfOf(emp.id) ? `(CPF: ${cpfOf(emp.id)})` : '(Sem CPF)'} • {emp.legal_company_name || emp.company?.legal_name || emp.company?.name || 'Órbita'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Preview Card of Selected Employee with CPF & Razão Social */}
              {(() => {
                const sel = employees.find((e) => e.id === payEmpId);
                if (!sel) return null;
                const hasCpf = Boolean(cpfOf(sel.id));
                const hasCompany = Boolean(sel.legal_company_name || sel.company?.legal_name || sel.company?.name);

                return (
                  <div className="p-4 bg-[#070d1e] border border-[#1e2d54] rounded-2xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-purple-500/20 text-purple-300 font-bold flex items-center justify-center text-xs border border-purple-500/30">
                          {sel.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-xs sm:text-sm">{sel.name}</h4>
                          <p className="text-[11px] text-slate-400">{sel.position || sel.department || 'Geral'}</p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${
                          hasCpf ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/50' : 'bg-red-950/50 text-red-300 border-red-800/50'
                        }`}>
                          CPF: {cpfOf(sel.id) || 'Não cadastrado'}
                        </span>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-300 flex items-center gap-1.5 pt-1 border-t border-[#172545]/60">
                      <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Empresa / Razão Social de Contratação: <strong>{sel.legal_company_name || sel.company?.legal_name || sel.company?.name || 'Órbita Comércio e Serviços Ltda'}</strong></span>
                    </div>

                    {(!hasCpf || !hasCompany) && (
                      <div className="p-2.5 bg-amber-950/30 border border-amber-500/30 rounded-xl flex items-center gap-2 text-[11px] text-amber-300">
                        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>Recomendação: Complete o CPF e Razão Social deste colaborador no módulo de Funcionários para manter a conformidade fiscal.</span>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Month & Type */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Mês de Competência *
                  </label>
                  <input
                    type="month"
                    required
                    value={payMonth}
                    onChange={(e) => setPayMonth(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500 font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Tipo de Folha / Recibo *
                  </label>
                  <select
                    value={payType}
                    onChange={(e) => setPayType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-purple-500"
                  >
                    <option value="mensal">Folha Mensal (Salário)</option>
                    <option value="adiantamento">Adiantamento Salarial (40%)</option>
                    <option value="decimo_terceiro">13º Salário (1ª / 2ª Parcela)</option>
                    <option value="ferias">Recibo de Férias</option>
                    <option value="irpf">Informe de Rendimentos IRPF</option>
                  </select>
                </div>
              </div>

              {/* Financial values */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Proventos (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={payGrossAmount}
                    onChange={(e) => setPayGrossAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Descontos (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={payDeductions}
                    onChange={(e) => setPayDeductions(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100 font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Líquido a Receber (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0,00"
                    value={payNetAmount}
                    onChange={(e) => setPayNetAmount(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-emerald-400 font-bold font-mono focus:outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* PDF File Upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Arquivo PDF da Contabilidade <span className="text-red-400">*</span>
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,application/pdf"
                  onChange={(e) => setPayFile(e.target.files?.[0] || null)}
                  className="w-full px-3.5 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-300 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-purple-600 file:text-white hover:file:bg-purple-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">Anexe o contracheque ou espelho contábil oficial fornecido pela contabilidade em formato PDF.</p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowUploadPayslipModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl hover:bg-[#121f3f] transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={uploadingPay}
                  className="px-5 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-purple-600/30 transition-all flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {uploadingPay ? 'Publicando...' : 'Publicar Holerite & Notificar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
