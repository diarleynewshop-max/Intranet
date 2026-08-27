# 🚀 Roadmap Estratégico & Evolução Contínua — Órbita Intranet

Planejamento estratégico, visão consolidada por setores e **blocos de evolução contínua** para a plataforma corporativa Órbita Intranet.

---

## Melhorias priorizadas apos homologacao

Lista objetiva das proximas melhorias para deixar a intranet mais completa, controlada e pronta para uso continuo pela empresa.

### Sessao de atualizacao - 2026-08-23

- Entregue a base funcional dos itens 1, 2, 5, 6 e 7.
- Auditoria ampliada com trigger no banco para modulos principais.
- Central de tarefas ampliada com pendencias reais de Financeiro, DP, Beneficios, Formularios, Treinamentos e TI.
- Dashboard por setor recebeu filtros de periodo e empresa.
- Busca global adicionada no topo do app.
- Controle de cadastros agora mostra pendentes, aprovados, rejeitados e historico de revisao.

### Sessao de atualizacao - 2026-08-24

- **Formularios & Documentos — implementacao local pronta, aguardando aplicar a migration e publicar.**
- Novo bucket privado `private-documents` para os proximos arquivos, com URL temporaria e RLS por destinatario, gestor e visibilidade.
- Fluxo de destinatarios com prazo, pendente, assinado, respondido e recusado; pendencias agora sao individuais na Central de Tarefas.
- Assinatura registra aceite explicito, data/hora, hash SHA-256, versao do arquivo, copia assinada e metadados do navegador.
- Criador de formularios internos com campos de texto, texto longo, data, selecao e aceite; respostas ficam imutaveis e vinculadas ao colaborador.
- Catalogacao por categoria, setor, empresa, vigencia, versao, filtros, preview, historico e arquivamento sem apagar a trilha.
- Documentos publicos legados foram preservados; a tela oferece migracao manual para o bucket privado, com exclusao da copia antiga somente apos upload validado.

### Sessao de atualizacao - 2026-08-25

- **Termos patrimoniais e movimentacoes entre empresas â€” implementacao local pronta; migrations pendentes de aplicacao no Supabase.**
- Novo aceite obrigatorio e versionado para Termos de Uso, Politica de Seguranca e Politica de Privacidade, sem reabrir a tela durante a renovacao silenciosa do token.
- Tela propria **Termos Patrimoniais**: entrega e devolucao individual de ativos, pessoa cadastrada ou Nome + CPF manual, assinatura presencial, fotos por tipo de ativo, PDF final com hash e opcao de visualizar/imprimir.
- Cadastro de ativo de TI agora exige Empresa responsavel; o inventario permanece separado da tela de termos.
- Movimentacao entre empresas: emprestimo com data de retorno, transferencia definitiva e declaracao de perda/assalto com numero do B.O.
- Solicitar ativo de outra loja gera pedido pendente para o gerente da empresa proprietaria; somente ele ou admin pode aprovar ou recusar. Emprestimo exige retorno registrado antes de encerrar o fluxo.
- Emissor, recebedor e gerente da empresa do recebedor recebem notificacao e veem o mesmo termo com status de assinado, devolvido, rascunho ou cancelado na tela Termos Patrimoniais.
- Tema claro revisado para remover superficies brancas agressivas, corrigir contraste e impedir corte do modal de assinatura.

1. [x] **Auditoria geral e logs administrativos** - Base funcional entregue em 2026-08-23
   - Registrar quem criou, editou, aprovou, rejeitou ou excluiu registros importantes.
   - Exibir logs recentes para o admin acompanhar alteracoes sensiveis.
   - Cobrir primeiro: colaboradores, cadastros pendentes, permissoes, pagamentos, comunicados e arquivos.
   - Inicio aplicado: tabela `audit_logs`, helper de gravacao, logs recentes na tela de Equipe e auditoria de colaboradores/cadastros/permissoes.
   - Sessao 2026-08-23: trigger `audit_tracked_changes` aplicado em modulos operacionais como financeiro, comunicados, agenda, arquivos, empresas, TI, beneficios, DP, RH, diretoria e riscos.
2. [x] **Central de tarefas e pendencias** - Base funcional entregue em 2026-08-23
   - Reunir em um unico painel tudo que o usuario precisa resolver.
   - Exibir aprovacoes, pagamentos, assinaturas, treinamentos, chamados e cadastros pendentes.
   - Atualizar em tempo real quando uma nova tarefa for criada ou concluida.
   - Inicio aplicado: tabela `task_items`, realtime, componente `Minhas Pendencias` no Dashboard e atalhos para cadastros/pagamentos pendentes.
   - Sessao 2026-08-23: adicionadas pendencias automaticas de pagamentos aprovados, DP, beneficios/reembolsos, documentos sem assinatura, treinamentos e chamados de TI.
3. [x] **Relatorios e exportacoes** - Entregue em 2026-08-27
   - Exportar Excel/CSV e Modo Executivo para Impressão/PDF dos principais modulos.
   - Fechamento mensal consolidado de benefícios por empresa (custo empresa x subsídio x desconto folha).
   - Relatório consolidado de horas, férias, atestados médicos e abonos para fechamento da folha no DP.
   - Extrato gerencial de pagamentos e despesas financeiras com filtros.
   - Inventário patrimonial e termos de responsabilidade de ativos de TI.
4. [x] **E-mail SMTP e comunicacoes corporativas** - Migration & Templates entregues em 2026-08-27
   - Templates corporativos padronizados (Boas-vindas/Acesso liberado, Aprovação de Pagamentos, Termos Patrimoniais).
   - Tabela de templates e logs de disparo com auditoria (`email_templates`, `email_dispatch_logs`).
5. [x] **Dashboard por setor** - Base funcional entregue em 2026-08-23
   - Criar indicadores separados para RH, DP, Financeiro, TI e Diretoria.
   - Mostrar pendencias, volume por periodo, SLA, aprovados/rejeitados e produtividade.
   - Inicio aplicado: bloco `Dashboard por setor` com KPIs por Financeiro, RH, DP, TI e Diretoria, usando contadores reais do Supabase e atalhos para cada modulo.
   - Sessao 2026-08-23: adicionados filtros de periodo e empresa para leitura gerencial.
6. [x] **Busca global** - Entregue em 2026-08-23
   - Pesquisar colaboradores, comunicados, eventos, arquivos, chamados e solicitacoes em uma barra unica.
   - Sessao 2026-08-23: busca no topo do app com resultados por colaboradores, comunicados, agenda, arquivos, financeiro, TI e cadastros.
7. [x] **Status de cadastro mais claro** - Entregue em 2026-08-23
   - Admin visualizar pendente, aprovado, rejeitado e data de revisao.
   - Usuario receber mensagem objetiva do motivo quando o acesso ainda nao estiver liberado.
   - Sessao 2026-08-23: painel de cadastros com filtros por status, contadores e historico de solicitacao/revisao.
8. [x] **Painel de permissoes e auditoria RBAC** - Entregue em 2026-08-27
   - Controle granular de acesso por cargo, tela e ação (`role_access_settings`).
   - Auditoria completa com histórico de alterações antes/depois, filtros e exportação CSV.
9. [x] **Notificacoes avancadas por modulo** - Entregue em 2026-08-27
   - Agrupamento e filtros por abas (Todas, Não lidas, Financeiro, Eventos, Chat, Comunicados).
   - Limpeza em lote e RSVP rápido de convites corporativos.
10. [ ] **Fluxo de aprovacao configuravel**
    - Permitir alcadas diferentes por valor, empresa, cargo e modulo.
    - Exemplo: gestor > gerente > diretoria.
11. [x] **Mobile / PWA** - Entregue em 2026-08-26
    - Manifesto PWA (`manifest.webmanifest`), Service Worker para cache e layout responsivo otimizado para celulares.
12. [x] **Base de conhecimento interna** - Entregue em 2026-08-25
    - POPs (Procedimentos Operacionais Padrão) catalogados por setor e empresa com leitor e editor.
13. [x] **Organograma e estrutura** - Entregue em 2026-08-26
    - Visualização hierárquica por diretoria, gerência, setor e empresa.
14. [x] **Onboarding completo do colaborador** - Entregue em 2026-08-27
    - Checklist interativo de admissão, acompanhamento de 30/60/90 dias e alertas de período de experiência.
15. [ ] **Backups e monitoramento**
    - Documentar rotina de backup, status do Supabase self-hosted, logs de erro e alertas de indisponibilidade.

### Backlog separado apos a sessao 2026-08-23

- **E-mail SMTP e comunicacoes externas**: configurar envio real de e-mail para cadastro aprovado/rejeitado, convites, lembretes e recuperacao.
- **Relatorios avancados**: filtros por periodo/empresa/status em todos os relatorios, PDF executivo e Excel formatado.
- **Painel de permissoes avancado**: filtros por cargo, historico de mudanca e comparacao entre perfis.
- **Notificacoes avancadas**: push no navegador, agrupamento por modulo e mais eventos automaticos.
- **Fluxo de aprovacao configuravel**: alcadas por valor, empresa, cargo e modulo.
- **Mobile/PWA**: revisao fina das telas principais no celular.
- **Base de conhecimento interna**: manuais, politicas e procedimentos por setor.
- **Organograma**: hierarquia visual por setor, empresa e lideranca.
- **Onboarding completo**: checklist de entrada com documentos, acessos, treinamentos e aceite de politicas.
- **Backups e monitoramento**: rotina documentada para VPS, Supabase, logs e alertas.

---

## 📌 Status Geral dos Setores (Módulos Base)

| Setor / Módulo | Status | Prioridade | Principais Funcionalidades |
| :--- | :---: | :---: | :--- |
| **Financeiro & Pagamentos** | ✅ Concluído | Alta | Contas a Pagar, Orçamentos, Quebra por Loja, Assinatura Digital e Comprovantes |
| **Compras & Requisições** | ✅ Concluído | Alta | Requisições de Compras, Cotações e Formulários |
| **Comunicação & Mural** | ✅ Concluído | Alta | Aniversariantes do Mês/Dia, Felicitações Diretas, Banners de Campanhas, Enquetes e Mural |
| **RH (Recursos Humanos)** | ✅ Concluído | Alta | Processos Seletivos Internos, Gestão de Vagas, Onboarding e Checklist de Desligamento |
| **DP (Departamento Pessoal)** | ✅ Concluído | Alta | Ponto Eletrônico, Espelho de Ponto, Atestados Médicos, Abonos, Banco de Horas e Holerites |
| **Benefícios & Empresas** | ✅ Concluído | Alta | Gestão Multi-Empresa, VR/VA, Linhas de VT, Dependentes de Saúde, Custos Empresa vs Colaborador |
| **Diretoria & Governança** | ✅ Concluído | Média | Painel Executivo (KPIs Consolidados), Atas Confidenciais e Central de Aprovações |
| **GRIS (Gestão de Riscos)** | ✅ Concluído | Média | Matriz de Riscos (Impacto x Probabilidade), Planos 5W2H e Checklists de Auditoria em Lojas |
| **Suporte TI & Ativos** | ✅ Concluído | Média | Gestão de Chamados com SLA, Inventário de Equipamentos/Máquinas |
| **LMS / Treinamentos** | ✅ Concluído | Média | Cursos Corporativos, Vídeos e Aulas de Capacitação |
| **Chat Corporativo** | ✅ Concluído | Média | Mensagens Diretas, Canais de Comunicação e Realtime |

---

# 🧱 BLOCOS DE EVOLUÇÃO E MELHORIAS

---

### 🛡️ BLOCO 1: Segurança, RBAC Granular & LGPD
*Garantir conformidade total com a LGPD e privacidade rigorosa entre colaboradores, gestores e RH/DP.*

- [ ] **Controle de Acesso por Papel (RBAC Granular)**:
  - Separação estrita de perfis: `Administrador`, `Diretoria`, `Gestor/Líder`, `RH`, `DP`, `Financeiro`, `TI` e `Colaborador`.
  - Colaborador padrão acessa **estritamente seu próprio portal** (seus holerites, seus benefícios, seu espelho de ponto, seus reembolsos e suas avaliações).
  - Ocultação de dados salariais e de custos de terceiros para não-administradores/RH.
- [ ] **Conformidade LGPD & Mascaramento**:
  - Mascaramento automático de CPF, contas bancárias e documentos sensíveis nas listagens gerais.
  - Termos de consentimento e aceite de privacidade registrados com timestamp e versão.
- [ ] **Validação de Políticas de Linha (RLS - Row Level Security)**:
  - Auditoria das tabelas `payslips`, `employee_benefit_allocations`, `payment_requests` e `hr_evaluations` com políticas RLS ativas no Supabase.

---

### 🗄️ BLOCO 2: Infraestrutura Supabase & Storage
*Homologação de armazenamento seguro de arquivos, logs e integridade de banco de dados.*

- [ ] **Organização e Políticas de Buckets de Storage**:
  - Configuração e validação das permissões nos buckets:
    - 🔒 `payslips`: Acesso restrito via autenticação/assinatura de URL para documentos e holerites.
    - 🔒 `receipts`: Comprovantes financeiros acessíveis apenas pelo solicitante, gestor e financeiro.
    - 🔒 `whistleblower-attachments`: Anexos de denúncias totalmente anônimos e blindados.
    - 🌐 `forms`, `avatars` e `company-logos`: Acesso público ou leitura autenticada otimizada.
- [ ] **Auditoria de Migrações em Produção**:
  - Verificação de execução das migrations recentes de CPF, logotipos de empresas e alocação de benefícios.

---

### ⚡ BLOCO 3: Performance, Mobile & PWA
*Otimização de velocidade de carregamento, responsividade e experiência em dispositivos móveis.*

- [ ] **Code-Splitting & Lazy Loading (`React.lazy` + `Suspense`)**:
  - Divisão do bundle principal (~1.48 MB) para carregamento sob demanda dos módulos secundários (`DepartmentPersonnel`, `Payments`, `Benefits`, `Announcements`, `Calendar`, `ExecutiveBoard`).
  - Redução de até 70% no tempo de abertura inicial da aplicação.
- [ ] **PWA (Progressive Web App) & Mobile-First**:
  - Configuração do manifesto PWA e Service Worker para permitir "Instalar aplicativo" no celular do colaborador.
  - Otimização das telas de Ponto Diário, Solicitação de Reembolso e Holerites para uso rápido na palma da mão.
- [ ] **Notificações Web / Push em Tempo Real**:
  - Alertas instantâneos no navegador para aprovações de reembolso, novos holerites disponíveis e comunicados urgentes.

---

### 📊 BLOCO 4: Relatórios, Exportações & Operações em Lote
*Facilitar a rotina operacional do RH, DP e Financeiro com automações de dados em massa.*

- [ ] **Exportação de Relatórios Corporativos**:
  - Exportação em **Excel / CSV** do fechamento mensal de benefícios por filial/empresa.
  - Relatório consolidado de horas trabalhadas, atestados e abonos para fechamento da folha.
  - Extrato de pagamentos e reembolsos filtrado por centro de custo e período.
- [ ] **Importações em Lote**:
  - Importação de lote de holerites em PDF com indexação automática por CPF.
  - Importação/Atualização cadastral de colaboradores via planilha Excel.

---

### 🎯 BLOCO 5: Supercharger dos Módulos Funcionais
*Refinamento e novas capacidades dentro dos módulos existentes.*

- [ ] **Benefícios & Empresas**:
  - Extrato individual para o colaborador detalhando: `Valor Total`, `Subsídio Pago pela Empresa` e `Desconto em Folha`.
  - Histórico de vigência e adesão a planos de saúde/odonto.
- [ ] **Departamento Pessoal & Férias**:
  - Alerta inteligente de vencimento de período aquisitivo de férias (evitar férias em dobro).
  - Cálculo automático de saldo residual de férias e abono pecuniário (venda de 1/3).
- [ ] **Pagamentos & Reembolsos**:
  - Alçadas de aprovação em múltiplos níveis (Ex: Gestor Direto ➔ Gerência ➔ Diretoria).
  - Categorização com plano de contas contábil/financeiro.
- [ ] **LMS & Capacitação**:
  - Emissão automática de **Certificado de Conclusão em PDF** com validação de autenticidade.
- [ ] **Chat & Comunicação**:
  - Suporte a reações com emojis, envio de imagens e arquivos nas conversas.

---

### 🔗 BLOCO 6: Integrações Externas & Automações
*Conexão do ecossistema Órbita com ferramentas de mercado e mensageria.*

- [ ] **Notificações via WhatsApp / E-mail**:
  - Disparo de aviso no WhatsApp/E-mail corporativo para lembretes de ponto, aprovações pendentes e holerite disponível.
- [ ] **Integração com Sistemas de Folha e Ponto**:
  - Geração de layout de arquivo padronizado para exportação/importação com softwares de folha (Senior, Totvs, Domínio, Secullum).

---

## 📅 Visão Geral do Cronograma de Evolução

```mermaid
gantt
    title Cronograma Estratégico por Blocos
    dateFormat  YYYY-MM-DD
    section Módulos Base (Concluídos)
    Estrutura & Todos os Setores Core   :done, base1, 2026-08-01, 2026-08-21
    section Bloco 1 & 2
    Segurança, RBAC, LGPD & Storage     :active, b1, 2026-08-22, 2026-08-28
    section Bloco 3
    Performance (Lazy Loading) & PWA    :b2, 2026-08-29, 2026-09-05
    section Bloco 4
    Relatórios Excel/PDF & Lote         :b3, 2026-09-06, 2026-09-12
    section Bloco 5 & 6
    Evoluções Avançadas & Integrações   :b4, 2026-09-13, 2026-09-25
```
