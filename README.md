# ✅ Fluxo — Agenda de Demandas

App (web + instalável no celular/PC) para organizar demandas **pessoais e profissionais** com agenda, lembretes, alertas insistentes e resumos diários. **Custo zero**: GitHub Pages + Supabase (plano grátis).

## Funcionalidades

| | |
|---|---|
| ✍️ **Captura rápida** | `Enviar relatório sexta 14h #trabalho !alta` → data, área e prioridade automáticas |
| 🏠💼 **Duas áreas** | Pessoal e Profissional, com filtro animado em todas as telas |
| ☀️ **Hoje** | Saudação, progresso do dia, atrasadas ("mover tudo para hoje") |
| 📥 **Entrada** | Capture sem pensar em data, organize depois |
| 🗓️ **Próximos** | 14 dias, com mapa de carga |
| 📅 **Agenda** | Semana/dia/mês, arraste demandas para horários (time blocking), estique para mudar a duração |
| 🧱 **Quadro (Kanban)** | Entrada → A fazer → Fazendo → Aguardando → Feito |
| 🎯 **Matriz de Eisenhower** | Arraste entre os quadrantes |
| 📊 **Painel** | Concluídas por dia, sequência, pontualidade e equilíbrio pessoal × profissional |
| 🔔 **Alertas** | Vários lembretes por demanda, **alerta insistente** (repete a cada 5 min), botões *Concluir* / *Adiar* direto na notificação |
| 🌅 **Resumos** | Resumo da manhã e da noite, horário de silêncio, sem alertas profissionais no fim de semana |
| 🔁 **Repetição** | Diária, dias úteis, semanal e mensal |
| ✨ **Animações** | Confete ao concluir, check desenhado, deslizar para concluir/excluir, transições, tema claro/escuro |

Atalhos: **N** ou **Ctrl+K** = nova demanda · **1–8** = trocar de tela · **Ctrl+Enter** = salvar no editor.

Sintaxe da captura rápida: `hoje`, `amanhã`, `sexta`, `dia 20`, `10/01`, `15h`, `9:30`, `daqui a 2 horas`, `em 3 dias`, `#trabalho`, `#pessoal`, `#projeto`, `!urgente`/`!alta`/`!media`/`!baixa` (ou `!1`–`!4`), `*` (importante), `!!` (alerta insistente).

---

## Rodar no PC

```powershell
npm install
npm run dev
```

Abra http://localhost:5173. Sem o Supabase configurado, o app funciona no **modo local** (dados ficam só no navegador).

---

## Configurar a nuvem (Supabase) — grátis

1. Crie uma conta em https://supabase.com e um **novo projeto** (região São Paulo).
2. **Banco de dados:** em *SQL Editor > New query*, cole o conteúdo de `supabase/migrations/20261216000000_inicial.sql` e clique em **Run**.
3. **Chaves do app:** em *Project Settings > API*, copie a *Project URL* e a chave *anon public* para o arquivo `.env.local` (a chave VAPID pública já está nele).
4. **Login:** em *Authentication > URL Configuration*, adicione a URL do seu site (ex.: `https://SEU-USUARIO.github.io/agenda-demandas/`) e `http://localhost:5173` em *Redirect URLs*.
   - Opcional: para **confirmar o cadastro sem e-mail**, desative *Authentication > Providers > Email > Confirm email*.
   - Opcional: para o **login com Google**, ative *Providers > Google* (precisa criar credenciais OAuth grátis no Google Cloud).
5. **Funções de notificação** (no terminal, dentro da pasta do projeto):
   ```powershell
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   npx supabase secrets set --env-file supabase/functions/.env
   npx supabase functions deploy enviar-lembretes --no-verify-jwt
   npx supabase functions deploy acao-lembrete --no-verify-jwt
   ```
   O arquivo `supabase/functions/.env` já tem as chaves VAPID e o `CRON_SECRET` gerados. **Não publique esse arquivo** (ele já está no `.gitignore`). Troque o `VAPID_SUBJECT` pelo seu e-mail.
6. **Agendador (a cada minuto):** abra `supabase/cron.sql`, troque `SEU_PROJECT_REF` e `SEU_CRON_SECRET` (o valor de `CRON_SECRET` em `supabase/functions/.env`) e rode no *SQL Editor*.

## Publicar no GitHub Pages — grátis

1. Crie um repositório no GitHub chamado `agenda-demandas` e envie o código:
   ```powershell
   git remote add origin https://github.com/SEU-USUARIO/agenda-demandas.git
   git push -u origin main
   ```
2. No repositório: *Settings > Pages > Source* = **GitHub Actions**.
3. Em *Settings > Secrets and variables > Actions*, crie os secrets:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_VAPID_PUBLIC_KEY` (a mesma do `.env.local`)
4. Rode o workflow **Publicar no GitHub Pages** (aba *Actions*) ou faça um novo push. O site fica em `https://SEU-USUARIO.github.io/agenda-demandas/`.

O workflow **Manter Supabase ativo** faz uma consulta leve 2x por semana para o projeto grátis não ser pausado.

## Acesso (uso pessoal, sem conta)

Não há cadastro nem e-mail. Na primeira abertura você define um **código pessoal**; em cada aparelho novo (PC, celular) digite o mesmo código uma única vez e o app fica conectado. Depois do primeiro acesso, novos cadastros ficam bloqueados no Supabase, então só o seu código funciona.

Esqueceu o código? Ele pode ser redefinido no painel do Supabase (*Authentication > Users*).

## Instalar como app

- **Android / PC (Chrome, Edge):** menu do navegador → *Instalar app* (ou o botão em *Ajustes*).
- **iPhone (iOS 16.4+):** Safari → *Compartilhar* → *Adicionar à Tela de Início*. Abra pelo ícone e ative as notificações em *Ajustes*.

## Limites do plano grátis

- Supabase: 500 MB de banco e 500 mil execuções de função por mês (o agendador usa cerca de 43 mil).
- Os alertas podem chegar com até cerca de 1 minuto de atraso.
- O GitHub desativa workflows agendados depois de 60 dias sem atividade no repositório. Se isso acontecer, reative-o na aba *Actions*.

## Estrutura

```
src/
  lib/        estado (store), parser PT-BR, dados local/nuvem, push, alertas
  components/ captura rápida, item animado, editor, quadro arrastável
  views/      Hoje, Entrada, Próximos, Agenda, Quadro, Matriz, Painel, Ajustes, Login
  sw.ts       service worker: cache offline + notificações com botões
supabase/
  migrations/ tabelas + segurança (cada usuário só vê os próprios dados)
  functions/  enviar-lembretes (cron) e acao-lembrete (botões da notificação)
  cron.sql    agenda a verificação a cada minuto
```
