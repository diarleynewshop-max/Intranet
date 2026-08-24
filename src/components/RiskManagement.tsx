import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldAlert,
  AlertTriangle,
  ClipboardCheck,
  Plus,
  X,
  Target,
  Lock,
  Check,
  BookOpen,
  FileCheck,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  FileText,
} from "lucide-react";
import {
  supabase,
  type Employee,
  type Company,
  type RiskMatrixItem,
  type NonConformity,
  type AuditChecklist,
  type GrisStandardProcedure,
  type GrisProcedureAcknowledgment,
} from "@/lib/supabase";
import { hasPermission } from "@/lib/permissions";
import { WhistleblowerModal } from "./WhistleblowerModal";

interface RiskManagementProps {
  currentEmployee: Employee | null;
  employees: Employee[];
}

type RiskTab =
  "matriz" | "nao_conformidades" | "auditorias" | "pops" | "denuncias";

const STORE_CHECKLIST_ITEMS = [
  "Abertura da loja e alarme conferidos pelo responsável.",
  "CFTV, câmeras e gravação funcionando.",
  "Extintores válidos, acessíveis e áreas de fuga desobstruídas.",
  "Chaves, cofre e áreas restritas sob controle de acesso.",
  "Gavetas, sangrias e fechamento de caixa conferidos.",
  "Comprovantes de sangria e divergências arquivados.",
  "Recebimento de mercadoria conferido com nota fiscal e volumes.",
  "Avarias, vencidos e quebras segregados e registrados.",
  "Estoque organizado, sem caixas obstruindo circulação.",
  "Etiquetas de preço e validade conferidas no salão de vendas.",
  "Produtos de alto risco protegidos e inventariados.",
  "EPIs disponíveis e utilizados pela equipe.",
  "Limpeza, iluminação e estrutura sem risco imediato.",
  "Equipe orientada sobre POPs obrigatórios e prevenção de perdas.",
  "Pendências críticas comunicadas ao gestor no mesmo dia.",
].map((item, index) => ({
  id: `loja-${index + 1}`,
  item,
  checked: true,
  observation: "",
}));

const riskScore = (
  impact: RiskMatrixItem["impact"],
  probability: RiskMatrixItem["probability"],
) => {
  const impactWeight = { baixo: 1, medio: 2, alto: 3, critico: 4 }[impact];
  const probabilityWeight = { baixa: 1, media: 2, alta: 3, quase_certa: 4 }[
    probability
  ];
  return impactWeight * probabilityWeight;
};

export function RiskManagement({
  currentEmployee,
  employees,
}: RiskManagementProps) {
  const [activeTab, setActiveTab] = useState<RiskTab>("matriz");
  const [loading, setLoading] = useState(true);

  // GRIS State
  const [risks, setRisks] = useState<RiskMatrixItem[]>([]);
  const [nonConformities, setNonConformities] = useState<NonConformity[]>([]);
  const [audits, setAudits] = useState<AuditChecklist[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);

  // POPs State
  const [procedures, setProcedures] = useState<GrisStandardProcedure[]>([]);
  const [acknowledgments, setAcknowledgments] = useState<
    GrisProcedureAcknowledgment[]
  >([]);
  const [showNewPopModal, setShowNewPopModal] = useState(false);
  const [popCode, setPopCode] = useState("");
  const [popTitle, setPopTitle] = useState("");
  const [popCategory, setPopCategory] =
    useState<GrisStandardProcedure["category"]>("operacoes");
  const [popSummary, setPopSummary] = useState("");
  const [popDocUrl, setPopDocUrl] = useState("");
  const [popVersion, setPopVersion] = useState("1.0");
  const [popMandatory, setPopMandatory] = useState(true);
  const [savingPop, setSavingPop] = useState(false);

  // Whistleblower Modal State
  const [showWhistleblowerModal, setShowWhistleblowerModal] = useState(false);

  // Risk Modal State
  const [showRiskModal, setShowRiskModal] = useState(false);
  const [riskTitle, setRiskTitle] = useState("");
  const [riskCategory, setRiskCategory] =
    useState<RiskMatrixItem["category"]>("operacional");
  const [riskImpact, setRiskImpact] =
    useState<RiskMatrixItem["impact"]>("medio");
  const [riskProb, setRiskProb] =
    useState<RiskMatrixItem["probability"]>("media");
  const [riskMitigation, setRiskMitigation] = useState("");
  const [savingRisk, setSavingRisk] = useState(false);

  // Non-Conformity (5W2H) Modal State
  const [showNcModal, setShowNcModal] = useState(false);
  const [ncTitle, setNcTitle] = useState("");
  const [ncStoreId, setNcStoreId] = useState("");
  const [ncSeverity, setNcSeverity] =
    useState<NonConformity["severity"]>("media");
  const [ncDesc, setNcDesc] = useState("");
  const [ncRootCause, setNcRootCause] = useState("");
  const [ncWhat, setNcWhat] = useState("");
  const [ncWhy, setNcWhy] = useState("");
  const [ncWhere, setNcWhere] = useState("");
  const [ncWhen, setNcWhen] = useState("");
  const [ncWho, setNcWho] = useState("");
  const [ncResponsibleId, setNcResponsibleId] = useState("");
  const [ncHow, setNcHow] = useState("");
  const [ncHowMuch, setNcHowMuch] = useState("");
  const [ncDeadline, setNcDeadline] = useState("");
  const [savingNc, setSavingNc] = useState(false);

  // Audit Checklist Modal State
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditTitle, setAuditTitle] = useState("");
  const [auditStoreId, setAuditStoreId] = useState("");
  const [auditDate, setAuditDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [auditItems, setAuditItems] = useState(STORE_CHECKLIST_ITEMS);
  const [newAuditItem, setNewAuditItem] = useState("");
  const [auditNotes, setAuditNotes] = useState("");
  const [savingAudit, setSavingAudit] = useState(false);
  const [expandedNcId, setExpandedNcId] = useState<string | null>(null);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  const canManageRisks = hasPermission(currentEmployee?.role, "manage_risks");
  const isTi = /\bti\b|tecnologia|informática|informatica/i.test(
    `${currentEmployee?.position || ""} ${currentEmployee?.department || ""}`,
  );
  const isDirector =
    currentEmployee?.role === "admin" ||
    /diretor/i.test(currentEmployee?.position || "");
  const canPublishPops =
    currentEmployee?.role === "gerente" || isDirector || isTi;
  const canManageStoreChecklist = canManageRisks || isTi;

  // Load Data
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        { data: rData },
        { data: ncData },
        { data: aData },
        { data: compData },
        { data: popData },
        { data: ackData },
      ] = await Promise.all([
        supabase
          .from("risk_matrix")
          .select("*, owner:employees(*)")
          .order("created_at", { ascending: false }),
        supabase
          .from("non_conformities")
          .select("*, company:companies(*), responsible:employees(*)")
          .order("created_at", { ascending: false }),
        supabase
          .from("audit_checklists")
          .select("*, company:companies(*), auditor:employees(*)")
          .order("created_at", { ascending: false }),
        supabase.from("companies").select("*").order("name"),
        supabase
          .from("gris_standard_procedures")
          .select("*, creator:employees(*)")
          .order("code"),
        currentEmployee
          ? supabase
              .from("gris_procedure_acknowledgments")
              .select("*")
              .eq("employee_id", currentEmployee.id)
          : Promise.resolve({ data: [] }),
      ]);

      if (rData) setRisks(rData as RiskMatrixItem[]);
      if (ncData) setNonConformities(ncData as NonConformity[]);
      if (aData) setAudits(aData as AuditChecklist[]);
      if (compData) setCompanies(compData as Company[]);
      if (ackData) setAcknowledgments(ackData as GrisProcedureAcknowledgment[]);

      if (popData && popData.length > 0) {
        setProcedures(popData as GrisStandardProcedure[]);
      } else {
        // Fallback default POPs
        setProcedures([
          {
            id: "pop-1",
            code: "POP-OP-001",
            title: "Procedimento de Abertura & Fechamento de Loja",
            category: "operacoes",
            version: "2.1",
            document_url: "https://placeholder.pdf",
            summary:
              "Diretrizes obrigatórias de segurança, conferência de alarmes, gavetas de dinheiro e luzes.",
            is_mandatory: true,
            created_at: new Date().toISOString(),
          },
          {
            id: "pop-2",
            code: "POP-CX-004",
            title: "Manual de Recebimento de Mercadorias e Quebras",
            category: "lojas",
            version: "1.4",
            document_url: "https://placeholder.pdf",
            summary:
              "Passo a passo de conferência de notas fiscais, volumes e reporte imediato de avarias.",
            is_mandatory: true,
            created_at: new Date().toISOString(),
          },
          {
            id: "pop-3",
            code: "POP-TI-009",
            title: "Política de Segurança da Informação & Senhas",
            category: "ti",
            version: "3.0",
            document_url: "https://placeholder.pdf",
            summary:
              "Regras de bloqueio de tela, complexidade de senhas e uso de e-mail corporativo.",
            is_mandatory: true,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.error("Erro ao carregar dados de GRIS:", err);
    } finally {
      setLoading(false);
    }
  }, [currentEmployee]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Acknowledge POP
  const handleAcknowledgePop = async (popId: string) => {
    if (!currentEmployee) return;
    try {
      await supabase.from("gris_procedure_acknowledgments").insert({
        procedure_id: popId,
        employee_id: currentEmployee.id,
      });

      setAcknowledgments((prev) => [
        ...prev,
        {
          id: "temp-" + Date.now(),
          procedure_id: popId,
          employee_id: currentEmployee.id,
          acknowledged_at: new Date().toISOString(),
        } as GrisProcedureAcknowledgment,
      ]);

      alert("Confirmação de leitura e ciência registrada com sucesso!");
    } catch (err: any) {
      alert("Erro ao confirmar leitura: " + err.message);
    }
  };

  // Create POP
  const handleCreatePop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !currentEmployee ||
      !canPublishPops ||
      !popCode.trim() ||
      !popTitle.trim()
    )
      return;

    setSavingPop(true);
    try {
      const { data, error } = await supabase
        .from("gris_standard_procedures")
        .insert({
          code: popCode.trim().toUpperCase(),
          title: popTitle.trim(),
          category: popCategory,
          summary: popSummary.trim() || null,
          document_url: popDocUrl.trim() || "https://placeholder.pdf",
          version: popVersion.trim() || "1.0",
          is_mandatory: popMandatory,
          created_by: currentEmployee.id,
        })
        .select("*, creator:employees(*)")
        .single();

      if (error) throw error;

      setProcedures((prev) => [...prev, data as GrisStandardProcedure]);
      setShowNewPopModal(false);
      setPopCode("");
      setPopTitle("");
      setPopSummary("");
      setPopDocUrl("");
      setPopVersion("1.0");
      setPopMandatory(true);
      alert("Procedimento Operacional Padrão publicado com sucesso!");
    } catch (err: any) {
      alert("Erro ao publicar POP: " + err.message);
    } finally {
      setSavingPop(false);
    }
  };

  // Create Risk
  const handleCreateRisk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !riskTitle.trim()) return;

    setSavingRisk(true);
    try {
      const { data, error } = await supabase
        .from("risk_matrix")
        .insert({
          title: riskTitle.trim(),
          category: riskCategory,
          impact: riskImpact,
          probability: riskProb,
          mitigation_plan: riskMitigation.trim(),
          owner_id: currentEmployee.id,
          status: "ativo",
        })
        .select("*, owner:employees(*)")
        .single();

      if (error) throw error;

      setRisks((prev) => [data as RiskMatrixItem, ...prev]);
      setShowRiskModal(false);
      setRiskTitle("");
      setRiskMitigation("");
      alert("Risco registrado na Matriz de Riscos Corporativos!");
    } catch (err: any) {
      alert("Erro ao registrar risco: " + err.message);
    } finally {
      setSavingRisk(false);
    }
  };

  const resetNonConformityForm = () => {
    setNcTitle("");
    setNcStoreId("");
    setNcSeverity("media");
    setNcDesc("");
    setNcRootCause("");
    setNcWhat("");
    setNcWhy("");
    setNcWhere("");
    setNcWhen("");
    setNcWho("");
    setNcResponsibleId("");
    setNcHow("");
    setNcHowMuch("");
    setNcDeadline("");
  };

  const handleCreateNonConformity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !ncTitle.trim() || !ncDesc.trim()) return;
    setSavingNc(true);
    try {
      const responsible = employees.find(
        (person) => person.id === ncResponsibleId,
      );
      const { data, error } = await supabase
        .from("non_conformities")
        .insert({
          title: ncTitle.trim(),
          store_id: ncStoreId || null,
          severity: ncSeverity,
          description: ncDesc.trim(),
          root_cause: ncRootCause.trim() || null,
          action_plan: {
            what: ncWhat.trim(),
            why: ncWhy.trim(),
            where: ncWhere.trim(),
            when: ncWhen.trim(),
            who: ncWho.trim() || responsible?.name || "",
            how: ncHow.trim(),
            how_much: ncHowMuch.trim(),
          },
          responsible_id: ncResponsibleId || null,
          deadline: ncDeadline || null,
          status: "aberto",
          created_by: currentEmployee.id,
        })
        .select("*, company:companies(*), responsible:employees(*)")
        .single();
      if (error) throw error;
      setNonConformities((prev) => [data as NonConformity, ...prev]);
      setShowNcModal(false);
      resetNonConformityForm();
      alert("Não conformidade registrada com plano de ação 5W2H.");
    } catch (err: any) {
      alert("Erro ao registrar não conformidade: " + err.message);
    } finally {
      setSavingNc(false);
    }
  };

  const handleUpdateNcStatus = async (
    nc: NonConformity,
    status: NonConformity["status"],
  ) => {
    try {
      const { error } = await supabase
        .from("non_conformities")
        .update({ status })
        .eq("id", nc.id);
      if (error) throw error;
      setNonConformities((prev) =>
        prev.map((item) => (item.id === nc.id ? { ...item, status } : item)),
      );
    } catch (err: any) {
      alert("Erro ao atualizar plano 5W2H: " + err.message);
    }
  };

  const handleCreateAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentEmployee || !canManageStoreChecklist || !auditTitle.trim())
      return;
    setSavingAudit(true);
    try {
      const checkedItems = auditItems.filter((item) => item.checked).length;
      const score = auditItems.length
        ? Math.round((checkedItems / auditItems.length) * 100)
        : 0;
      const { data, error } = await supabase
        .from("audit_checklists")
        .insert({
          title: auditTitle.trim(),
          store_id: auditStoreId || null,
          auditor_id: currentEmployee.id,
          audit_date: auditDate,
          items: auditItems,
          score,
          notes: auditNotes.trim() || null,
          status: "concluido",
        })
        .select("*, company:companies(*), auditor:employees(*)")
        .single();
      if (error) throw error;
      setAudits((prev) => [data as AuditChecklist, ...prev]);
      setShowAuditModal(false);
      setAuditTitle("");
      setAuditStoreId("");
      setAuditDate(new Date().toISOString().split("T")[0]);
      setAuditItems(STORE_CHECKLIST_ITEMS);
      setAuditNotes("");
      alert(`Checklist salvo com score de ${score}%.`);
    } catch (err: any) {
      alert("Erro ao salvar checklist: " + err.message);
    } finally {
      setSavingAudit(false);
    }
  };

  const updateAuditItem = (
    id: string,
    changes: Partial<(typeof auditItems)[number]>,
  ) => {
    setAuditItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  };

  const addAuditItem = () => {
    if (!isTi || !newAuditItem.trim()) return;
    setAuditItems((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        item: newAuditItem.trim(),
        checked: true,
        observation: "",
      },
    ]);
    setNewAuditItem("");
  };

  const removeAuditItem = (id: string) => {
    if (!isTi || auditItems.length <= 1) return;
    setAuditItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-[#172545] pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <ShieldAlert className="w-7 h-7 text-amber-400" />
            GRIS — Gestão de Riscos, Compliance & Prevenção de Perdas
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Mapeamento preventivo, planos 5W2H, auditoria em lojas, repositório
            de POPs e linha ética.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => setShowWhistleblowerModal(true)}
            className="px-4 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-amber-600/30 flex items-center gap-2 transition-all"
          >
            <Lock className="w-4 h-4" />
            Canal de Denúncias Anônimo
          </button>

          {canManageRisks && activeTab === "matriz" && (
            <button
              onClick={() => setShowRiskModal(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/30 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Mapear Novo Risco
            </button>
          )}

          {canPublishPops && activeTab === "pops" && (
            <button
              onClick={() => setShowNewPopModal(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-600/30 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Novo Procedimento (POP)
            </button>
          )}

          {canManageRisks && activeTab === "nao_conformidades" && (
            <button
              onClick={() => setShowNcModal(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-600/30 flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Novo plano 5W2H
            </button>
          )}

          {canManageStoreChecklist && activeTab === "auditorias" && (
            <button
              onClick={() => setShowAuditModal(true)}
              className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl text-xs font-semibold shadow-lg shadow-emerald-600/30 flex items-center gap-1.5"
            >
              <ClipboardList className="w-4 h-4" /> Checklist de loja
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryCard
          label="Riscos críticos"
          value={
            risks.filter(
              (risk) => riskScore(risk.impact, risk.probability) >= 9,
            ).length
          }
          detail="impacto x probabilidade"
          tone="rose"
        />
        <SummaryCard
          label="Planos 5W2H abertos"
          value={
            nonConformities.filter(
              (item) =>
                item.status !== "resolvido" && item.status !== "cancelado",
            ).length
          }
          detail="não conformidades"
          tone="amber"
        />
        <SummaryCard
          label="Checklists abaixo de 90%"
          value={audits.filter((audit) => Number(audit.score) < 90).length}
          detail="auditorias de loja"
          tone="orange"
        />
        <SummaryCard
          label="POPs pendentes"
          value={
            procedures.filter(
              (pop) =>
                pop.is_mandatory &&
                !acknowledgments.some((ack) => ack.procedure_id === pop.id),
            ).length
          }
          detail="leitura obrigatória"
          tone="blue"
        />
      </div>

      {loading && (
        <p className="text-center text-xs text-slate-500">
          Atualizando dados do GRIS...
        </p>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#172545] pb-2 overflow-x-auto no-scrollbar flex-nowrap">
        <button
          onClick={() => setActiveTab("matriz")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === "matriz"
              ? "bg-amber-600/20 text-amber-400 border border-amber-500/40 shadow-md"
              : "text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]"
          }`}
        >
          <Target className="w-4 h-4" />
          <span>Matriz de Riscos (Impacto x Probabilidade)</span>
        </button>

        <button
          onClick={() => setActiveTab("pops")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === "pops"
              ? "bg-blue-600/20 text-blue-400 border border-blue-500/40 shadow-md"
              : "text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]"
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Biblioteca de POPs & Políticas</span>
        </button>

        <button
          onClick={() => setActiveTab("nao_conformidades")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === "nao_conformidades"
              ? "bg-rose-600/20 text-rose-400 border border-rose-500/40 shadow-md"
              : "text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]"
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Não Conformidades & Planos 5W2H</span>
        </button>

        <button
          onClick={() => setActiveTab("auditorias")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
            activeTab === "auditorias"
              ? "bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 shadow-md"
              : "text-slate-400 hover:text-slate-200 hover:bg-[#0b1428]"
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>Checklists de Auditoria em Lojas</span>
        </button>
      </div>

      {/* TAB: MATRIZ DE RISCOS */}
      {activeTab === "matriz" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {risks.map((r) => (
              <div
                key={r.id}
                className="bg-[#0b1428] border border-[#172545] rounded-2xl p-5 shadow-xl space-y-4 hover:border-amber-500/30 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      {r.category}
                    </span>
                    <h4 className="text-base font-bold text-white mt-2">
                      {r.title}
                    </h4>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      r.impact === "critico" || r.impact === "alto"
                        ? "bg-red-500/10 text-red-400 border border-red-500/30"
                        : "bg-blue-500/10 text-blue-400"
                    }`}
                  >
                    Impacto {r.impact}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                  <div className="rounded-lg bg-[#070d1e] border border-[#1e2d54] p-2">
                    <span className="block text-slate-500 uppercase">
                      Probabilidade
                    </span>
                    <strong className="text-slate-200 capitalize">
                      {r.probability.replace("_", " ")}
                    </strong>
                  </div>
                  <div className="rounded-lg bg-[#070d1e] border border-[#1e2d54] p-2">
                    <span className="block text-slate-500 uppercase">
                      Nível
                    </span>
                    <strong
                      className={
                        riskScore(r.impact, r.probability) >= 9
                          ? "text-rose-400"
                          : "text-amber-300"
                      }
                    >
                      {riskScore(r.impact, r.probability)}/16
                    </strong>
                  </div>
                  <div className="rounded-lg bg-[#070d1e] border border-[#1e2d54] p-2">
                    <span className="block text-slate-500 uppercase">Dono</span>
                    <strong className="text-slate-200 line-clamp-1">
                      {r.owner?.name || "Não definido"}
                    </strong>
                  </div>
                </div>

                <div className="bg-[#070d1e] p-3 rounded-xl border border-[#1e2d54] text-xs text-slate-300">
                  <span className="font-semibold text-slate-400 block mb-1">
                    Plano de Mitigação:
                  </span>
                  {r.mitigation_plan || "Monitoramento preventivo periódico."}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: POPS & POLÍTICAS */}
      {activeTab === "pops" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {procedures.map((pop) => {
              const isAcknowledged = acknowledgments.some(
                (a) => a.procedure_id === pop.id,
              );
              return (
                <div
                  key={pop.id}
                  className="bg-[#0b1428] border border-[#172545] rounded-2xl p-5 shadow-xl flex flex-col justify-between space-y-4 hover:border-blue-500/40 transition-all"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                        {pop.code} (v{pop.version})
                      </span>
                      {pop.is_mandatory && (
                        <span className="px-2 py-0.5 bg-rose-500/10 text-rose-400 rounded text-[10px] font-bold border border-rose-500/20 uppercase">
                          Obrigatório
                        </span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-white">
                      {pop.title}
                    </h4>
                    <p className="text-xs text-slate-400">{pop.summary}</p>
                    <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                      <span>Responsável: {pop.creator?.name || "GRIS"}</span>
                      {pop.document_url &&
                        pop.document_url !== "https://placeholder.pdf" && (
                          <a
                            href={pop.document_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-400 hover:text-blue-300 flex items-center gap-1"
                          >
                            <FileText className="w-3 h-3" /> Abrir POP
                          </a>
                        )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#172545] space-y-2">
                    {isAcknowledged ? (
                      <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-semibold bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20 justify-center">
                        <Check className="w-4 h-4" />
                        Leitura & Ciência Confirmadas
                      </div>
                    ) : (
                      <button
                        onClick={() => handleAcknowledgePop(pop.id)}
                        className="w-full py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-blue-600/30 flex items-center justify-center gap-1.5 transition-all"
                      >
                        <FileCheck className="w-4 h-4" />
                        Declarar Leitura & Ciência
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: NÃO CONFORMIDADES */}
      {activeTab === "nao_conformidades" && (
        <div className="space-y-4">
          {nonConformities.length === 0 && (
            <EmptyState
              icon={<AlertTriangle className="w-6 h-6" />}
              title="Nenhum plano 5W2H aberto"
              text="Registre uma não conformidade e atribua ação, prazo e responsável."
            />
          )}
          {nonConformities.map((nc) => {
            const isExpanded = expandedNcId === nc.id;
            const plan = nc.action_plan || {
              what: "",
              why: "",
              where: "",
              when: "",
              who: "",
              how: "",
              how_much: "",
            };
            return (
              <article
                key={nc.id}
                className="overflow-hidden rounded-2xl border border-[#172545] bg-[#0b1428] shadow-xl"
              >
                <button
                  type="button"
                  onClick={() => setExpandedNcId(isExpanded ? null : nc.id)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left hover:bg-[#0d1932]"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-rose-400">
                        {nc.severity}
                      </span>
                      <span className="rounded-full border border-slate-600 bg-slate-800 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                        {nc.status.replace("_", " ")}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {nc.company?.name || "Loja não informada"}
                      </span>
                    </div>
                    <h4 className="mt-2 text-sm font-bold text-white">
                      {nc.title}
                    </h4>
                    <p className="mt-1 line-clamp-1 text-xs text-slate-400">
                      {nc.description}
                    </p>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-slate-400 transition-transform ${isExpanded ? "rotate-180" : ""}`}
                  />
                </button>
                {isExpanded && (
                  <div className="space-y-4 border-t border-[#172545] p-4">
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                      <InfoBlock
                        label="Descrição / evidência"
                        value={nc.description}
                      />
                      <InfoBlock
                        label="Causa raiz"
                        value={nc.root_cause || "Em apuração"}
                      />
                    </div>
                    <div className="rounded-xl border border-rose-500/20 bg-[#070d1e] p-4">
                      <div className="mb-3 flex items-center gap-2">
                        <Target className="w-4 h-4 text-rose-400" />
                        <h5 className="text-xs font-bold uppercase tracking-wider text-rose-300">
                          Plano de ação 5W2H
                        </h5>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                        <InfoBlock label="O quê?" value={plan.what} />
                        <InfoBlock label="Por quê?" value={plan.why} />
                        <InfoBlock label="Onde?" value={plan.where} />
                        <InfoBlock label="Quando?" value={plan.when} />
                        <InfoBlock
                          label="Quem?"
                          value={
                            plan.who || nc.responsible?.name || "Não definido"
                          }
                        />
                        <InfoBlock label="Como?" value={plan.how} />
                        <InfoBlock
                          label="Quanto custa?"
                          value={plan.how_much || "Não informado"}
                        />
                        <InfoBlock
                          label="Prazo"
                          value={
                            nc.deadline
                              ? new Date(
                                  `${nc.deadline}T12:00:00`,
                                ).toLocaleDateString("pt-BR")
                              : "Não definido"
                          }
                        />
                      </div>
                    </div>
                    {canManageRisks &&
                      nc.status !== "resolvido" &&
                      nc.status !== "cancelado" && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            onClick={() =>
                              handleUpdateNcStatus(nc, "em_tratamento")
                            }
                            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300"
                          >
                            Colocar em tratamento
                          </button>
                          <button
                            onClick={() =>
                              handleUpdateNcStatus(nc, "resolvido")
                            }
                            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300"
                          >
                            Marcar resolvido
                          </button>
                        </div>
                      )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* TAB: AUDITORIAS */}
      {activeTab === "auditorias" && (
        <div className="space-y-4">
          {audits.map((a) => (
            <React.Fragment key={a.id}>
              <div className="p-4 bg-[#0b1428] border border-[#172545] rounded-2xl space-y-3">
                <div>
                  <h4 className="text-sm font-bold text-white">{a.title}</h4>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {a.company?.name || "Loja não informada"} · Auditor:{" "}
                    {a.auditor?.name || "Não informado"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Data: {new Date(a.audit_date).toLocaleDateString("pt-BR")} •
                    Score: {a.score}%
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                  {a.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setExpandedAuditId(expandedAuditId === a.id ? null : a.id)
                }
                className="flex items-center gap-1 text-xs font-semibold text-blue-400 hover:text-blue-300"
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${expandedAuditId === a.id ? "rotate-180" : ""}`}
                />{" "}
                Ver checklist completo
              </button>
              {expandedAuditId === a.id && (
                <div className="space-y-2 border-t border-[#172545] pt-3">
                  {a.items.map((item) => (
                    <div
                      key={item.id}
                      className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${item.checked ? "border-emerald-500/15 bg-emerald-500/5 text-slate-300" : "border-rose-500/25 bg-rose-500/10 text-rose-200"}`}
                    >
                      {item.checked ? (
                        <CheckCircle2 className="mt-0.5 w-4 h-4 shrink-0 text-emerald-400" />
                      ) : (
                        <AlertTriangle className="mt-0.5 w-4 h-4 shrink-0 text-rose-400" />
                      )}
                      <div>
                        <p>{item.item}</p>
                        {item.observation && (
                          <p className="mt-1 text-[11px] text-amber-300">
                            Obs.: {item.observation}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                  {a.notes && (
                    <div className="rounded-lg border border-slate-700 bg-[#070d1e] p-3 text-xs text-slate-300">
                      <strong className="text-slate-400">
                        Observações gerais:
                      </strong>{" "}
                      {a.notes}
                    </div>
                  )}
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* MODAL: NOVO POP */}
      {showNewPopModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">
                Publicar Procedimento Operacional Padrão
              </h3>
              <button
                onClick={() => setShowNewPopModal(false)}
                className="p-2 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePop} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Código do POP *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: POP-OP-012"
                    value={popCode}
                    onChange={(e) => setPopCode(e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Categoria *
                  </label>
                  <select
                    value={popCategory}
                    onChange={(e) => setPopCategory(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                  >
                    <option value="operacoes">Operações</option>
                    <option value="lojas">Lojas</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="rh">RH</option>
                    <option value="ti">TI</option>
                    <option value="seguranca">Segurança</option>
                    <option value="compliance">Compliance</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Versão
                  </label>
                  <input
                    type="text"
                    value={popVersion}
                    onChange={(e) => setPopVersion(e.target.value)}
                    placeholder="Ex: 1.0"
                    className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                  />
                </div>
                <label className="flex items-center gap-2 self-end px-3 py-2.5 rounded-xl bg-[#070d1e] border border-[#1e2d54] text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={popMandatory}
                    onChange={(e) => setPopMandatory(e.target.checked)}
                    className="accent-blue-500"
                  />{" "}
                  Leitura obrigatória
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Título do Procedimento *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Regras de Manuseio de Valores e Fechamento de Caixa"
                  value={popTitle}
                  onChange={(e) => setPopTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Resumo das Diretrizes
                </label>
                <textarea
                  rows={3}
                  placeholder="Explique resumidamente o objetivo do POP..."
                  value={popSummary}
                  onChange={(e) => setPopSummary(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Link do documento completo (opcional)
                </label>
                <input
                  type="url"
                  value={popDocUrl}
                  onChange={(e) => setPopDocUrl(e.target.value)}
                  placeholder="https://.../POP.pdf"
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowNewPopModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPop}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30"
                >
                  {savingPop ? "Publicando..." : "Publicar POP"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NOVO RISCO */}
      {showNcModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-4xl rounded-3xl border border-[#172545] bg-[#0b1428] p-6 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Nova não conformidade · Plano 5W2H
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Registre o desvio, defina a ação e atribua a responsabilidade.
                </p>
              </div>
              <button
                onClick={() => setShowNcModal(false)}
                className="p-2 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateNonConformity} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Título da não conformidade *">
                  <input
                    required
                    value={ncTitle}
                    onChange={(e) => setNcTitle(e.target.value)}
                    placeholder="Ex: Divergência no fechamento de caixa"
                    className="form-input sm:col-span-2"
                  />
                </Field>
                <Field label="Severidade">
                  <select
                    value={ncSeverity}
                    onChange={(e) =>
                      setNcSeverity(e.target.value as NonConformity["severity"])
                    }
                    className="form-input"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                    <option value="grave">Grave</option>
                  </select>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Loja / unidade">
                  <select
                    value={ncStoreId}
                    onChange={(e) => {
                      setNcStoreId(e.target.value);
                      setNcWhere(
                        companies.find(
                          (company) => company.id === e.target.value,
                        )?.name || "",
                      );
                    }}
                    className="form-input"
                  >
                    <option value="">Selecione</option>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Prazo">
                  <input
                    type="date"
                    value={ncDeadline}
                    onChange={(e) => {
                      setNcDeadline(e.target.value);
                      setNcWhen(e.target.value);
                    }}
                    className="form-input"
                  />
                </Field>
              </div>
              <Field label="Descrição / evidência *">
                <textarea
                  required
                  rows={2}
                  value={ncDesc}
                  onChange={(e) => setNcDesc(e.target.value)}
                  placeholder="O que foi encontrado, onde e qual evidência existe?"
                  className="form-input resize-none"
                />
              </Field>
              <Field label="Causa raiz">
                <textarea
                  rows={2}
                  value={ncRootCause}
                  onChange={(e) => setNcRootCause(e.target.value)}
                  placeholder="Por que o desvio aconteceu?"
                  className="form-input resize-none"
                />
              </Field>
              <div className="rounded-2xl border border-rose-500/25 bg-[#070d1e] p-4">
                <div className="mb-3 flex items-center gap-2">
                  <Target className="w-4 h-4 text-rose-400" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    5W2H obrigatório para execução
                  </h4>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="What · O quê? *">
                    <input
                      required
                      value={ncWhat}
                      onChange={(e) => setNcWhat(e.target.value)}
                      className="form-input"
                    />
                  </Field>
                  <Field label="Why · Por quê? *">
                    <input
                      required
                      value={ncWhy}
                      onChange={(e) => setNcWhy(e.target.value)}
                      className="form-input"
                    />
                  </Field>
                  <Field label="Where · Onde? *">
                    <input
                      required
                      value={ncWhere}
                      onChange={(e) => setNcWhere(e.target.value)}
                      className="form-input"
                    />
                  </Field>
                  <Field label="When · Quando? *">
                    <input
                      required
                      value={ncWhen}
                      onChange={(e) => setNcWhen(e.target.value)}
                      placeholder="Ex: até 30/08"
                      className="form-input"
                    />
                  </Field>
                  <Field label="Who · Responsável *">
                    <select
                      required
                      value={ncResponsibleId}
                      onChange={(e) => {
                        setNcResponsibleId(e.target.value);
                        setNcWho(
                          employees.find(
                            (person) => person.id === e.target.value,
                          )?.name || "",
                        );
                      }}
                      className="form-input"
                    >
                      <option value="">Selecione</option>
                      {employees.map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}{" "}
                          {person.position ? `· ${person.position}` : ""}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="How · Como? *">
                    <input
                      required
                      value={ncHow}
                      onChange={(e) => setNcHow(e.target.value)}
                      className="form-input"
                    />
                  </Field>
                  <Field label="How much · Quanto custa?">
                    <input
                      value={ncHowMuch}
                      onChange={(e) => setNcHowMuch(e.target.value)}
                      placeholder="Ex: R$ 0,00 / orçamento"
                      className="form-input"
                    />
                  </Field>
                </div>
              </div>
              <div className="flex justify-end gap-3 border-t border-[#172545] pt-4">
                <button
                  type="button"
                  onClick={() => setShowNcModal(false)}
                  className="rounded-xl bg-[#070d1e] px-4 py-2 text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  disabled={savingNc}
                  className="rounded-xl bg-gradient-to-r from-rose-600 to-red-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-rose-600/30"
                >
                  {savingNc ? "Salvando..." : "Abrir plano 5W2H"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAuditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-4xl rounded-3xl border border-[#172545] bg-[#0b1428] p-6 shadow-2xl sm:p-8">
            <div className="mb-5 flex items-center justify-between border-b border-[#172545] pb-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Checklist de Auditoria da Loja
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Marque os itens conformes e descreva as pendências
                  encontradas.
                </p>
              </div>
              <button
                onClick={() => setShowAuditModal(false)}
                className="p-2 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAudit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Nome da vistoria *">
                  <input
                    required
                    value={auditTitle}
                    onChange={(e) => setAuditTitle(e.target.value)}
                    placeholder="Ex: Vistoria semanal"
                    className="form-input"
                  />
                </Field>
                <Field label="Loja / unidade">
                  <select
                    value={auditStoreId}
                    onChange={(e) => setAuditStoreId(e.target.value)}
                    className="form-input"
                  >
                    <option value="">Selecione</option>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Data">
                  <input
                    type="date"
                    value={auditDate}
                    onChange={(e) => setAuditDate(e.target.value)}
                    className="form-input"
                  />
                </Field>
              </div>
              <div className="rounded-2xl border border-[#1e2d54] bg-[#070d1e] p-3">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Checklist operacional ·{" "}
                    {auditItems.filter((item) => item.checked).length}/
                    {auditItems.length} conforme(s)
                  </h4>
                  <span className="text-xs font-bold text-emerald-400">
                    Score previsto:{" "}
                    {auditItems.length
                      ? Math.round(
                          (auditItems.filter((item) => item.checked).length /
                            auditItems.length) *
                            100,
                        )
                      : 0}
                    %
                  </span>
                </div>
                {isTi && (
                  <div className="mb-4 rounded-xl border border-blue-500/25 bg-blue-500/5 p-3">
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-xs font-bold text-blue-300">
                        Personalizar modelo do checklist (TI)
                      </p>
                      <button
                        type="button"
                        onClick={() => setAuditItems(STORE_CHECKLIST_ITEMS)}
                        className="text-[11px] font-semibold text-slate-400 hover:text-white"
                      >
                        Restaurar padrão
                      </button>
                    </div>
                    <div className="space-y-2">
                      {auditItems.map((item) => (
                        <div key={`edit-${item.id}`} className="flex gap-2">
                          <input
                            value={item.item}
                            onChange={(e) =>
                              updateAuditItem(item.id, { item: e.target.value })
                            }
                            className="form-input py-1.5"
                          />
                          <button
                            type="button"
                            onClick={() => removeAuditItem(item.id)}
                            title="Remover item"
                            className="rounded-lg border border-rose-500/30 px-2 text-rose-400 hover:bg-rose-500/10"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={newAuditItem}
                        onChange={(e) => setNewAuditItem(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addAuditItem();
                          }
                        }}
                        placeholder="Novo item do checklist"
                        className="form-input py-1.5"
                      />
                      <button
                        type="button"
                        onClick={addAuditItem}
                        className="rounded-lg bg-blue-600 px-3 text-xs font-bold text-white"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  {auditItems.map((item) => (
                    <div
                      key={item.id}
                      className={`grid gap-2 rounded-xl border p-3 sm:grid-cols-[auto_1fr_220px] ${item.checked ? "border-emerald-500/15 bg-emerald-500/5" : "border-rose-500/25 bg-rose-500/10"}`}
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) =>
                          updateAuditItem(item.id, {
                            checked: e.target.checked,
                          })
                        }
                        className="mt-1 h-4 w-4 accent-emerald-500"
                      />
                      <span className="text-xs text-slate-200">
                        {item.item}
                      </span>
                      <input
                        value={item.observation || ""}
                        onChange={(e) =>
                          updateAuditItem(item.id, {
                            observation: e.target.value,
                          })
                        }
                        placeholder={
                          item.checked
                            ? "Observação opcional"
                            : "Descreva a pendência *"
                        }
                        required={!item.checked}
                        className="rounded-lg border border-[#1e2d54] bg-[#0b1428] px-2 py-1.5 text-xs text-white"
                      />
                    </div>
                  ))}
                </div>
              </div>
              <Field label="Observações gerais / providências imediatas">
                <textarea
                  rows={2}
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                  className="form-input resize-none"
                />
              </Field>
              <div className="flex justify-end gap-3 border-t border-[#172545] pt-4">
                <button
                  type="button"
                  onClick={() => setShowAuditModal(false)}
                  className="rounded-xl bg-[#070d1e] px-4 py-2 text-xs font-semibold text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  disabled={savingAudit}
                  className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-600/30"
                >
                  {savingAudit ? "Salvando..." : "Salvar checklist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showRiskModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-[#172545] pb-4">
              <h3 className="text-lg font-bold text-white">
                Mapear Risco na Matriz
              </h3>
              <button
                onClick={() => setShowRiskModal(false)}
                className="p-2 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRisk} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Descrição do Risco *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Falha no link de internet em dias de pico"
                  value={riskTitle}
                  onChange={(e) => setRiskTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Categoria
                  </label>
                  <select
                    value={riskCategory}
                    onChange={(e) => setRiskCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                    <option value="operacional">Operacional</option>
                    <option value="financeiro">Financeiro</option>
                    <option value="ti_seguranca">TI</option>
                    <option value="juridico">Jurídico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Impacto
                  </label>
                  <select
                    value={riskImpact}
                    onChange={(e) => setRiskImpact(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                    <option value="baixo">Baixo</option>
                    <option value="medio">Médio</option>
                    <option value="alto">Alto</option>
                    <option value="critico">Crítico</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Probabilidade
                  </label>
                  <select
                    value={riskProb}
                    onChange={(e) => setRiskProb(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-xs text-slate-100"
                  >
                    <option value="baixa">Baixa</option>
                    <option value="media">Média</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Plano de Mitigação / Ação
                </label>
                <textarea
                  rows={3}
                  placeholder="O que será feito para evitar ou minimizar este risco..."
                  value={riskMitigation}
                  onChange={(e) => setRiskMitigation(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
                <button
                  type="button"
                  onClick={() => setShowRiskModal(false)}
                  className="px-4 py-2 bg-[#070d1e] text-slate-300 text-xs font-semibold rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRisk}
                  className="px-5 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-600/30"
                >
                  {savingRisk ? "Salvando..." : "Salvar Risco"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CANAL DE DENÚNCIAS */}
      <WhistleblowerModal
        isOpen={showWhistleblowerModal}
        onClose={() => setShowWhistleblowerModal(false)}
      />
    </div>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: "rose" | "amber" | "orange" | "blue";
}) {
  const tones = {
    rose: "border-rose-500/25 bg-rose-500/10 text-rose-300",
    amber: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    orange: "border-orange-500/25 bg-orange-500/10 text-orange-300",
    blue: "border-blue-500/25 bg-blue-500/10 text-blue-300",
  };
  return (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
        {label}
      </p>
      <p className="mt-1 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-[11px] opacity-80">{detail}</p>
    </div>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#1e2d54] bg-[#0b1428] p-2.5">
      <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-200">
        {value || "Não informado"}
      </p>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  text,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#29436f] bg-[#0b1428] p-10 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400">
        {icon}
      </div>
      <h4 className="mt-3 text-sm font-bold text-white">{title}</h4>
      <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">{text}</p>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-xs font-semibold text-slate-300">
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}
