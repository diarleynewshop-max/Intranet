# Órbita — Intranet Corporativa & Comunicação Facilitada

Sistema completo de intranet corporativa para comunicação interna, gestão de equipes, controle financeiro de pagamentos, formulários com assinatura digital, agenda integrada e processos operacionais por setores.

---

## 📌 Roadmap de Implantação por Setor

Para conferir o planejamento completo, cronograma e especificações técnicas de cada setor, consulte o documento [ROADMAP.md](ROADMAP.md).

### 🏢 Setores & Módulos

- [x] **Financeiro** — Contas a pagar, solicitações de orçamento com rateio/quebra por loja, fluxo de aprovação com assinatura digital, envio de comprovante bancário e notificações em tempo real.
- [x] **Compras** — Requisições de suprimentos, formulários dinâmicos e controle de cotações.
- [ ] **Comunicação & Endomarketing** — Aniversariantes do mês e do dia, calendário de eventos da empresa, datas comemorativas e campanhas corporativas.
- [ ] **RH (Recursos Humanos)** — Gestão de demissão/desligamento com checklist digital, mural de processos seletivos internos e triagem de candidaturas.
- [ ] **DP (Departamento Pessoal)** — Controle e espelho de ponto eletrônico, envio de atestados médicos com CID e acompanhamento de banco de horas.
- [ ] **Benefícios** — Gestão e consulta de Vale Refeição (VR), Vale Alimentação (VA), Vale Transporte (VT), Plano de Saúde/Odontológico e convênios.
- [ ] **Diretoria** — Painel executivo com KPIs estratégicos consolidados, atas de reunião confidenciais e aprovações de alto nível.
- [ ] **GRIS (Gestão de Riscos)** — *(Em Aberto / Backlog)* Mapeamento de riscos, registro de não conformidades, auditoria de processos e prevenção de perdas.

---

## ✅ Funcionalidades Principais Concluídas

- [x] **Início (Dashboard)** — Visão geral com métricas, orçamentos pendentes, comunicados recentes e atalhos rápidos.
- [x] **Pagamentos & Orçamentos** — Rateio por loja, acionamento de aprovadores e pagadores, assinatura digital e comprovante anexado.
- [x] **Comunicados & Endomarketing** — Avisos com prioridades, comentários e reações interativas em tempo real.
- [x] **Agenda da Empresa & Google Calendar** — Eventos corporativos, convites com confirmação de presença (RSVP) e sincronização com Google Agenda.
- [x] **Formulários & Assinatura Digital** — Upload de arquivos (PDF/imagens), assinatura desenhada ou salva no perfil e download de voucher autenticado.
- [x] **Chat Interno** — Canais e grupos com Supabase Realtime, avatares e notificações.
- [x] **Gestão de Equipe & Hierarquia** — Organização de colaboradores por lojas/empresas e cargos com árvore de hierarquia.
- [x] **Perfil com Foto & Assinatura** — Edição de dados pessoais, upload de foto com preview e gerenciamento da assinatura digital.
- [x] **PWA (Mobile App)** — Suporte a Progressive Web App para instalação em smartphones e tablets.

---

## 🛠️ Tecnologias Utilizadas

- **Frontend:** React 18, TypeScript, Vite
- **Estilização:** Tailwind CSS, Lucide React
- **Backend & Realtime:** Supabase (PostgreSQL, Storage, Realtime, Auth, RLS)
- **Manipulação de PDF:** `pdf-lib`
- **Assinatura Digital:** Canvas `react-signature-canvas`

---

## 🚀 Como Executar Localmente

```bash
# 1. Instalar dependências
npm install

# 2. Configurar variáveis de ambiente (.env)
# VITE_SUPABASE_URL=...
# VITE_SUPABASE_ANON_KEY=...
# VITE_GOOGLE_CLIENT_ID=...apps.googleusercontent.com

# 3. Iniciar servidor de desenvolvimento
npm run dev
```
