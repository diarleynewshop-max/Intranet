import React from 'react';
import { X, Shield, FileText, Calendar, Lock, CheckCircle2, UserCheck, Scale, Database } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PrivacyPolicyModal({ isOpen, onClose }: ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#0b1428] border border-[#172545] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#172545] bg-[#070d1e]">
          <div className="flex items-center gap-2 text-blue-400 font-semibold text-lg">
            <Shield className="w-5 h-5" />
            <span>Política de Privacidade e Proteção de Dados</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm leading-relaxed text-slate-300">
          <p className="text-xs text-slate-400">Última atualização: 20 de Agosto de 2026 — Em conformidade com a LGPD (Lei nº 13.709/2018) e Google API Services.</p>

          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-400" />
            1. Visão Geral e Compromisso de Privacidade
          </h3>
          <p>
            O <strong>Órbita Intranet</strong> valoriza a privacidade e a segurança das informações de seus colaboradores e parceiros. Esta Política de Privacidade descreve como coletamos, tratamos, armazenamos e protegemos os dados pessoais no uso da plataforma corporativa.
          </p>

          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-blue-400" />
            2. Dados Pessoais Tratados
          </h3>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Identificação e Perfil:</strong> Nome completo, e-mail corporativo, foto de perfil, cargo, departamento e histórico de comunicados.</li>
            <li><strong>Autenticação e Acesso:</strong> Credenciais seguras e tokens de autenticação via Google Identity Services.</li>
            <li><strong>Registros de Uso:</strong> Logs de auditoria para segurança e conformidade interna.</li>
          </ul>

          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-400" />
            3. Integração com a Google Calendar API
          </h3>
          <p>
            O Órbita Intranet solicita acesso aos escopos <code className="bg-slate-900 px-1.5 py-0.5 rounded text-blue-300">calendar.events</code> e <code className="bg-slate-900 px-1.5 py-0.5 rounded text-blue-300">userinfo.email</code> exclusivamente para:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Sincronizar eventos, reuniões corporativas e compromissos criados na intranet diretamente na agenda do Google do usuário.</li>
            <li>Permitir o gerenciamento unificado do calendário corporativo.</li>
          </ul>
          <p className="bg-blue-950/40 border border-blue-900/50 p-3 rounded-xl text-blue-200 text-xs">
            <strong>Garantia de Não Compartilhamento:</strong> O Órbita Intranet não comercializa dados, não utiliza informações de agendas para publicidade e não treina modelos de inteligência artificial de terceiros com dados de usuários.
          </p>

          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-blue-400" />
            4. Conformidade com a LGPD (Lei nº 13.709/2018)
          </h3>
          <p>
            O tratamento de dados pessoais no Órbita Intranet fundamenta-se nas bases legais do Artigo 7º da LGPD, em especial para <strong>execução do contrato de trabalho/prestação de serviços</strong> e <strong>legítimo interesse corporativo</strong>, além de <strong>consentimento expresso</strong> para integrações com serviços externos como o Google.
          </p>

          <h3 className="text-base font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-400" />
            5. Segurança da Informação
          </h3>
          <p>
            Empregamos protocolos de criptografia SSL/TLS em todas as comunicações e controles rígidos de acesso por perfil (RBAC) no banco de dados.
          </p>

          <h3 className="text-base font-bold text-white">6. Canal de Contato e Encarregado de Dados (DPO)</h3>
          <p>
            Para exercer seus direitos de titular ou sanar dúvidas sobre privacidade, envie um e-mail para: <a href="mailto:diarley.newshop@gmail.com" className="text-blue-400 underline">diarley.newshop@gmail.com</a>.
          </p>
        </div>

        <div className="px-6 py-3 border-t border-[#172545] bg-[#070d1e] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-xl text-sm transition"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

export function LgpdModal({ isOpen, onClose }: ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#0b1428] border border-[#172545] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#172545] bg-[#070d1e]">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-lg">
            <Scale className="w-5 h-5" />
            <span>LGPD — Lei Geral de Proteção de Dados (Lei 13.709/2018)</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm leading-relaxed text-slate-300">
          <p className="text-xs text-slate-400">Diretrizes de Governança de Dados Pessoais do Órbita Intranet</p>

          <h3 className="text-base font-bold text-white">1. Princípios Aplicados</h3>
          <p>
            O Órbita Intranet adota integralmente os princípios do Art. 6º da LGPD:
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 bg-[#070d1e] border border-[#172545] rounded-xl">
              <strong className="text-blue-400">Finalidade:</strong> Tratamento apenas para propósitos legítimos e específicos de gestão e comunicação interna.
            </div>
            <div className="p-2.5 bg-[#070d1e] border border-[#172545] rounded-xl">
              <strong className="text-blue-400">Necessidade:</strong> Coleta limitada ao mínimo estritamente necessário para operação da intranet.
            </div>
            <div className="p-2.5 bg-[#070d1e] border border-[#172545] rounded-xl">
              <strong className="text-blue-400">Segurança:</strong> Medidas técnicas e administrativas aptas a proteger os dados de acessos não autorizados.
            </div>
            <div className="p-2.5 bg-[#070d1e] border border-[#172545] rounded-xl">
              <strong className="text-blue-400">Transparência:</strong> Informações claras e precisas sobre o tratamento de dados aos colaboradores.
            </div>
          </div>

          <h3 className="text-base font-bold text-white">2. Direitos do Titular dos Dados (Art. 18 da LGPD)</h3>
          <p>
            Como usuário e titular de dados no Órbita Intranet, você tem o direito de solicitar a qualquer momento:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong>Confirmação e Acesso:</strong> Confirmar se seus dados estão sendo tratados e obter cópia dos mesmos.</li>
            <li><strong>Correção:</strong> Solicitar a correção de dados incompletos, inexatos ou desatualizados.</li>
            <li><strong>Eliminação e Anonimização:</strong> Pedir a exclusão de dados desnecessários ou tratados com base no consentimento.</li>
            <li><strong>Revogação do Consentimento:</strong> Revogar permissões a qualquer momento (ex: integração com o Google Calendar).</li>
            <li><strong>Portabilidade:</strong> Solicitar a portabilidade dos dados cadastrais a outro fornecedor.</li>
          </ul>

          <h3 className="text-base font-bold text-white">3. Como Exercer seus Direitos (Encarregado / DPO)</h3>
          <div className="p-3.5 bg-emerald-950/30 border border-emerald-800/40 rounded-xl text-emerald-200 text-xs">
            <p className="font-semibold mb-1">Encarregado de Proteção de Dados (DPO):</p>
            <p>E-mail direto para requisições LGPD: <a href="mailto:diarley.newshop@gmail.com" className="underline font-bold text-emerald-300">diarley.newshop@gmail.com</a></p>
            <p className="mt-1 text-slate-400">Tempo de resposta estimado para requisições de titulares: até 15 dias úteis, conforme previsto em lei.</p>
          </div>
        </div>

        <div className="px-6 py-3 border-t border-[#172545] bg-[#070d1e] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium rounded-xl text-sm transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}

export function TermsModal({ isOpen, onClose }: ModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#0b1428] border border-[#172545] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#172545] bg-[#070d1e]">
          <div className="flex items-center gap-2 text-blue-400 font-semibold text-lg">
            <FileText className="w-5 h-5" />
            <span>Termos de Uso — Órbita Intranet</span>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-sm leading-relaxed text-slate-300">
          <p className="text-xs text-slate-400">Versão 2026.08.25 — Última atualização: 25 de Agosto de 2026</p>

          <h3 className="text-base font-bold text-white">1. Aceitação dos Termos</h3>
          <p>
            O acesso ao <strong>Órbita Intranet</strong> exige aceite expresso da versão vigente destes termos, da Política de Segurança e da Política de Privacidade. O aceite é registrado por usuário, versão, data e hora.
          </p>

          <h3 className="text-base font-bold text-white">2. Propósito da Aplicação</h3>
          <p>
            O <strong>Órbita Intranet</strong> é ambiente corporativo para comunicados, colaboração, documentos, assinaturas, agenda e gestão operacional. O acesso é pessoal, revogável e destinado às atividades autorizadas pela empresa.
          </p>

          <h3 className="text-base font-bold text-white">3. Responsabilidades do Usuário</h3>
          <p>
            O usuário deve manter suas credenciais sob sigilo, usar informações verdadeiras, respeitar colegas e proteger informações empresariais. É proibido compartilhar senha, divulgar documentos sem autorização, praticar fraude, assédio, ofensa, instalar software não autorizado ou usar o sistema para atividade ilícita.
          </p>

          <h3 className="text-base font-bold text-white">4. Segurança, registros e ativos</h3>
          <p>
            A empresa pode manter logs e evidências necessários à segurança, continuidade e auditoria, de forma proporcional e transparente. Perda, furto, dano ou acesso indevido deve ser comunicado imediatamente. Ativos corporativos são entregues por termo individual; não há desconto automático ou transferência do risco normal da atividade ao colaborador.
          </p>

          <h3 className="text-base font-bold text-white">5. Apuração e acesso</h3>
          <p>Violações serão apuradas antes de qualquer medida, observando a legislação, proporcionalidade e instrumentos coletivos aplicáveis. O acesso pode ser suspenso para segurança ou encerrado no desligamento.</p>
        </div>

        <div className="px-6 py-3 border-t border-[#172545] bg-[#070d1e] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-medium rounded-xl text-sm transition"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
