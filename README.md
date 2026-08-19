# Intranet — Sistema de Comunicação Interna

[![Open in Bolt](https://bolt.new/static/open-in-bolt.svg)](https://bolt.new/~/sb1-fqy1ycru)

Sistema completo de intranet corporativa para comunicação interna, com módulos de comunicados, agenda, formulários, planilhas, chat, gestão de funcionários e empresas.

---

## Roadmap

### Concluído

- [x] **Início (Dashboard)** — Visão geral com estatísticas (comunicados, eventos, funcionários, grupos), ações rápidas e resumos recentes.
- [x] **Comunicados** — Publicação de avisos oficiais com título, conteúdo e nível de prioridade (Alta, Média, Baixa).
- [x] **Agenda da Empresa** — Cadastro de eventos com data, hora, local e duração, agrupados por mês.
- [x] **Agenda com Convidados** — Marcar reunião com pessoas específicas; só os convidados e o organizador veem o evento.
- [x] **Integração Google Calendar** — Sincronização automática de eventos com o Google Agenda pessoal de cada usuário, com alerta de 30 minutos antes.
- [x] **Formulários (Upload)** — Subida de documentos (PDF, DOCX, XLSX, etc.) disponíveis para download.
- [x] **Assinatura sobre Documentos** — Sobreposição de assinatura em fotos (JPG, PNG) e PDFs, com posicionamento e redimensionamento.
- [x] **Assinatura Salva no Perfil** — Cada usuário cria e guarda sua assinatura no perfil, podendo reutilizar ou fazer nova a cada documento.
- [x] **Planilhas** — Criação e edição de planilhas colaborativas com colunas personalizáveis, adição/remoção de linhas e renomeação de colunas.
- [x] **Chat Interno** — Criação de grupos de conversa com seleção de membros; mensagens com atualização automática e Supabase Realtime.
- [x] **Funcionários** — Cadastro de funcionários com nome, e-mail, departamento, cargo, empresa e nível de hierarquia.
- [x] **Níveis de Hierarquia** — Administrador > Gerente > Supervisor > Operador > Funcionário, com mudança de nível direta no card.
- [x] **Empresas / Lojas** — Cadastro de empresas (ex: Loja 1, Matriz) com código e endereço; funcionários vinculados a cada loja.
- [x] **Visualização por Empresa** — Funcionários agrupados por empresa, com árvore de hierarquia expansível.
- [x] **Perfil do Usuário** — Tela de perfil com dados do usuário, edição de informações, upload de foto e gerenciamento de assinatura salva.
- [x] **Layout Responsivo** — Barra lateral fixa no desktop, menu hamburguer no mobile, design adaptável a todas as telas.
- [x] **Banco de Dados** — Schema completo no Supabase com RLS habilitado em todas as tabelas.
- [x] **Tela de Login** — Autenticação com e-mail/senha (Supabase Auth), com fluxo completo de cadastro, login e modo demonstração rápida.
- [x] **Isolamento de Dados por Usuário & Permissões** — Restrições por papel (Admin, Gerente, Supervisor, Operador, Funcionário).
- [x] **Notificações em Tempo Real** — Central de notificações com contador de não lidas e alertas instantâneos.
- [x] **Chat em Tempo Real (WebSocket)** — Inscrição Supabase Realtime para recebimento instantâneo de mensagens.
- [x] **Edição de Perfil & Upload de Foto** — Edição de nome, cargo, departamento e upload de foto de avatar.
- [x] **Comentários e Reações em Comunicados** — Comentários expansíveis e reações com emojis dinâmicos (👍, ❤️, 👏, 🎉, 💡).
- [x] **Filtros e Busca Global** — Campos de busca e filtros em Comunicados, Agenda e Formulários.
- [x] **Exportação de Planilhas** — Exportar planilhas para formato `.csv`.
- [x] **Permissões por Nível** — Restrições de criação/exclusão baseadas no score hierárquico.
- [x] **Histórico Auditado de Assinaturas** — Log completo com usuário, data e cópia do documento assinado.
- [x] **Compartilhamento de Documentos** — Controle de visibilidade (Todos vs Diretoria).
- [x] **Dashboard Analítico** — Métricas interativas e barras de progresso por prioridade e categoria.
- [x] **App Mobile (PWA)** — Configuração Progressive Web App com manifest.webmanifest e meta tags mobile.

---

## Tecnologias

- **Frontend:** React + TypeScript + Vite
- **Estilo:** Tailwind CSS
- **Ícones:** Lucide React
- **Backend:** Supabase (PostgreSQL + Storage + Realtime + Auth)
- **Assinatura em PDF:** pdf-lib
