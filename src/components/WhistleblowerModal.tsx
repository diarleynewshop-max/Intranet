import React, { useState } from 'react';
import {
  Lock,
  FileCheck,
  Send,
  X,
  AlertTriangle,
  Copy,
  Check,
  Eye,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface WhistleblowerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function WhistleblowerModal({ isOpen, onClose }: WhistleblowerModalProps) {
  const [mode, setMode] = useState<'new' | 'track'>('new');
  const [topic, setTopic] = useState('assedio');
  const [description, setDescription] = useState('');
  const [involvedParties, setInvolvedParties] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Result protocol
  const [generatedProtocol, setGeneratedProtocol] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Tracking state
  const [trackProtocol, setTrackProtocol] = useState('');
  const [trackingReport, setTrackingReport] = useState<any | null>(null);
  const [loadingTrack, setLoadingTrack] = useState(false);

  if (!isOpen) return null;

  const handleGenerateProtocolCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'DEN-';
    for (let i = 0; i < 4; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    code += '-';
    for (let i = 0; i < 4; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    return code;
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    setSubmitting(true);
    const protocol = handleGenerateProtocolCode();

    try {
      const { error } = await supabase.from('gris_whistleblower_reports').insert({
        protocol_code: protocol,
        topic,
        description: description.trim(),
        involved_parties: involvedParties.trim() || null,
        status: 'recebido',
      });

      if (error) throw error;

      setGeneratedProtocol(protocol);
    } catch (err: any) {
      alert('Erro ao registrar denúncia: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackProtocol.trim()) return;

    setLoadingTrack(true);
    try {
      /*
        A tabela só é legível pelo comitê (admin). O denunciante consulta pelo
        protocolo através desta função SECURITY DEFINER, que exige o código
        exato — sem ele, nada é devolvido.
      */
      const { data: rows, error } = await supabase.rpc('track_whistleblower_report', {
        p_code: trackProtocol.trim().toUpperCase(),
      });

      if (error) throw error;
      const data = Array.isArray(rows) ? rows[0] : rows;
      if (!data) {
        alert('Protocolo não encontrado. Verifique o código digitado.');
        setTrackingReport(null);
      } else {
        setTrackingReport(data);
      }
    } catch (err: any) {
      alert('Erro ao consultar protocolo: ' + err.message);
    } finally {
      setLoadingTrack(false);
    }
  };

  const handleCopy = () => {
    if (!generatedProtocol) return;
    navigator.clipboard.writeText(generatedProtocol);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#0b1428] border border-[#172545] rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-6 animate-scaleUp my-8">
        <div className="flex items-center justify-between border-b border-[#172545] pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Canal de Denúncias & Linha Ética</h3>
              <p className="text-xs text-slate-400">Garantia total de sigilo e anonimato</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-[#121f3f]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Switch Modes */}
        {!generatedProtocol && (
          <div className="flex bg-[#070d1e] p-1 rounded-xl border border-[#1e2d54]">
            <button
              type="button"
              onClick={() => {
                setMode('new');
                setTrackingReport(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'new' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-400'
              }`}
            >
              Fazer Nova Denúncia
            </button>
            <button
              type="button"
              onClick={() => setMode('track')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'track' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-400'
              }`}
            >
              Acompanhar Protocolo
            </button>
          </div>
        )}

        {generatedProtocol ? (
          <div className="text-center space-y-5 py-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center mx-auto">
              <FileCheck className="w-8 h-8" />
            </div>
            <div>
              <h4 className="text-lg font-bold text-white">Denúncia Registrada com Sucesso!</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                Guarde seu código de protocolo em local seguro. Ele é o **único meio** de acompanhar o andamento da apuração sem expor sua identidade.
              </p>
            </div>

            <div className="bg-[#070d1e] p-4 rounded-2xl border border-[#1e2d54] flex items-center justify-between gap-3 max-w-sm mx-auto">
              <span className="font-mono text-base font-bold text-amber-400 tracking-wider">
                {generatedProtocol}
              </span>
              <button
                onClick={handleCopy}
                className="px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 rounded-xl text-amber-300 text-xs font-semibold flex items-center gap-1 transition-all"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copiado!' : 'Copiar'}
              </button>
            </div>

            <div className="pt-4 border-t border-[#172545]">
              <button
                onClick={onClose}
                className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold text-xs rounded-xl shadow-lg"
              >
                Entendido & Fechar
              </button>
            </div>
          </div>
        ) : mode === 'new' ? (
          <form onSubmit={handleSubmitReport} className="space-y-4">
            <div className="p-3 bg-amber-950/20 border border-amber-500/20 rounded-xl text-xs text-amber-300 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Nenhum dado pessoal, IP ou login é vinculado a este formulário. O relato será encaminhado diretamente ao Comitê de Ética.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Assunto da Denúncia *</label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
              >
                <option value="assedio">Assédio Moral ou Sexual</option>
                <option value="fraude">Fraude Financeira / Desvio</option>
                <option value="discriminacao">Discriminação ou Preconceito</option>
                <option value="seguranca">Violação de Normas de Segurança</option>
                <option value="desvio_conduta">Desvio de Conduta Ética</option>
                <option value="outro">Outro Motivo</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Pessoas ou Setores Envolvidos (Opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Gerência da Loja 02 / Setor de Compras"
                value={involvedParties}
                onChange={(e) => setInvolvedParties(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Relato dos Fatos (O que, como e quando ocorreu) *
              </label>
              <textarea
                required
                rows={5}
                placeholder="Descreva a situação com o máximo de detalhes e datas possíveis..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#172545]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-[#070d1e] border border-[#1e2d54] text-slate-300 text-xs font-semibold rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold text-xs rounded-xl shadow-lg shadow-amber-600/30 flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Enviando...' : 'Enviar Denúncia Anônima'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <form onSubmit={handleTrackReport} className="flex gap-2">
              <input
                type="text"
                placeholder="Digite o código de protocolo (Ex: DEN-XXXX-XXXX)"
                value={trackProtocol}
                onChange={(e) => setTrackProtocol(e.target.value)}
                className="flex-1 px-4 py-2.5 bg-[#070d1e] border border-[#1e2d54] rounded-xl text-sm text-slate-100 focus:outline-none focus:border-amber-500 font-mono uppercase"
              />
              <button
                type="submit"
                disabled={loadingTrack}
                className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5"
              >
                <Eye className="w-4 h-4" />
                Consultar
              </button>
            </form>

            {trackingReport && (
              <div className="bg-[#070d1e] rounded-2xl p-4 border border-[#1e2d54] space-y-3 animate-fadeIn text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-mono font-bold text-amber-400">{trackingReport.protocol_code}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-500/10 text-blue-400 border border-blue-500/30">
                    Status: {trackingReport.status}
                  </span>
                </div>
                <div className="text-slate-300">
                  <span className="font-semibold text-slate-500 block mb-0.5">Assunto:</span>
                  {trackingReport.topic}
                </div>
                <div className="pt-2 border-t border-[#172545] text-slate-400">
                  <span className="font-semibold text-slate-300 block mb-0.5">Posicionamento do Comitê:</span>
                  {trackingReport.resolution_notes || 'Denúncia recebida e sob análise preliminar sigilosa pelo comitê.'}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
