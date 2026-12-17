// Chamada a cada minuto pelo pg_cron. Envia lembretes vencidos e os resumos diários via Web Push.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const SB_URL = Deno.env.get('SUPABASE_URL')!
const sb = createClient(SB_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:fluxo@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
)
const ACAO_URL = `${SB_URL}/functions/v1/acao-lembrete`
const MAX_TENTATIVAS = 20

type Sub = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string }
type Prefs = {
  user_id: string; resumo_manha: string; resumo_noite: string; timezone: string
  silencio_inicio: string; silencio_fim: string; silencio_fds_profissional: boolean
  ultimo_resumo_manha: string | null; ultimo_resumo_noite: string | null
}

function local(tz: string, d = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
      weekday: 'short', hour12: false,
    }).formatToParts(d).map((x) => [x.type, x.value]),
  )
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour === '24' ? '00' : p.hour}:${p.minute}`, dow: p.weekday as string }
}
const hm = (t: string) => t.slice(0, 5)
function noSilencio(p: Prefs | undefined, area: string, prioridade: number) {
  if (!p || prioridade === 1) return false
  const { hora, dow } = local(p.timezone)
  if (p.silencio_fds_profissional && area === 'profissional' && (dow === 'Sat' || dow === 'Sun')) return true
  const ini = hm(p.silencio_inicio), fim = hm(p.silencio_fim)
  return ini > fim ? hora >= ini || hora < fim : hora >= ini && hora < fim
}
function horaLocal(iso: string, tz: string) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

async function enviar(subs: Sub[], carga: Record<string, unknown>) {
  let enviados = 0
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(carga),
        { TTL: 3600, urgency: 'high' },
      )
      enviados++
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from('push_subscriptions').delete().eq('id', s.id)
      else console.error('push falhou', e?.statusCode, e?.body)
    }
  }))
  return enviados
}

async function avisar(subs: Sub[], userId: string, c: Record<string, any>) {
  await enviar(subs, c)
  await registrar(userId, c)
}

/** Guarda o alerta para o avisador do Windows buscar. */
async function registrar(userId: string, c: Record<string, any>) {
  const { error } = await sb.from('avisos').insert({
    user_id: userId, titulo: c.titulo, corpo: c.corpo ?? '',
    demanda_id: c.demandaId ?? null, lembrete_id: c.lembreteId ?? null, token: c.token ?? null,
    insistente: !!c.insistente,
  })
  if (error) console.error('avisos', error.message)
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== Deno.env.get('CRON_SECRET')) return new Response('proibido', { status: 401 })
  const agora = new Date()

  const [{ data: subsAll }, { data: prefsAll }] = await Promise.all([
    sb.from('push_subscriptions').select('id,user_id,endpoint,p256dh,auth'),
    sb.from('preferencias').select('*'),
  ])
  const subsPor = new Map<string, Sub[]>()
  for (const s of (subsAll ?? []) as Sub[]) subsPor.set(s.user_id, [...(subsPor.get(s.user_id) ?? []), s])
  const prefsPor = new Map(((prefsAll ?? []) as Prefs[]).map((p) => [p.user_id, p]))

  // ---------------- Lembretes ----------------
  const { data: pend, error } = await sb
    .from('lembretes')
    .select('id,user_id,quando,insistente,intervalo_min,enviado_em,tentativas,token,demanda:demandas(id,titulo,area,status,prioridade,prazo,inicio)')
    .eq('confirmado', false)
    .lte('quando', agora.toISOString())
    .limit(500)
  if (error) return new Response(error.message, { status: 500 })

  let n = 0
  for (const l of pend ?? []) {
    const d: any = Array.isArray(l.demanda) ? l.demanda[0] : l.demanda
    const idade = agora.getTime() - new Date(l.quando).getTime()
    if (!d || d.status === 'feito' || idade > 24 * 3600_000) {
      await sb.from('lembretes').update({ confirmado: true }).eq('id', l.id)
      continue
    }
    if (l.enviado_em && agora.getTime() - new Date(l.enviado_em).getTime() < l.intervalo_min * 60_000 - 5000) continue
    const prefs = prefsPor.get(l.user_id)
    if (noSilencio(prefs, d.area, d.prioridade)) continue

    const tz = prefs?.timezone ?? 'America/Sao_Paulo'
    const ref = d.inicio ?? d.prazo
    const emoji = d.area === 'profissional' ? '💼' : '🏠'
    const tent = (l.tentativas ?? 0) + 1
    const carga = {
      titulo: l.insistente ? `🔔 ${d.titulo}` : d.titulo,
      corpo: `${emoji} ${ref ? horaLocal(ref, tz) : ''}${l.insistente && tent > 1 ? ` · lembrete ${tent}` : ''}`.trim(),
      lembreteId: l.id, demandaId: d.id, token: l.token, acaoUrl: ACAO_URL, insistente: l.insistente,
    }
    await enviar(subsPor.get(l.user_id) ?? [], carga)
    await registrar(l.user_id, carga)
    await sb.from('lembretes').update({
      enviado_em: agora.toISOString(),
      tentativas: tent,
      confirmado: !l.insistente || tent >= MAX_TENTATIVAS,
    }).eq('id', l.id)
    n++
  }

  // ---------------- Resumos diários ----------------
  for (const p of prefsPor.values()) {
    const subs = subsPor.get(p.user_id) ?? []
    const { data: hoje, hora } = local(p.timezone)
    const manha = hora >= hm(p.resumo_manha) && hora < '12:00' && p.ultimo_resumo_manha !== hoje
    const noite = hora >= hm(p.resumo_noite) && p.ultimo_resumo_noite !== hoje
    if (!manha && !noite) continue

    const { data: abertas } = await sb
      .from('demandas').select('titulo,prazo,inicio,prioridade')
      .eq('user_id', p.user_id).neq('status', 'feito')
    const lista = abertas ?? []
    const doDia = lista.filter((x) => { const r = x.inicio ?? x.prazo; return r && local(p.timezone, new Date(r)).data === hoje })
      .sort((a, b) => (a.inicio ?? a.prazo).localeCompare(b.inicio ?? b.prazo))
    const atrasadas = lista.filter((x) => x.prazo && new Date(x.prazo) < agora && local(p.timezone, new Date(x.prazo)).data !== hoje)

    if (manha) {
      const top = doDia.slice(0, 3).map((x) => `• ${x.titulo}`).join('\n')
      await avisar(subs, p.user_id, {
        titulo: doDia.length ? `☀️ Bom dia! ${doDia.length} demanda${doDia.length > 1 ? 's' : ''} hoje` : '☀️ Bom dia! Agenda livre hoje',
        corpo: [top, atrasadas.length ? `⚠️ ${atrasadas.length} atrasada${atrasadas.length > 1 ? 's' : ''}` : ''].filter(Boolean).join('\n') || 'Que tal planejar seu dia?',
        tag: 'resumo-manha',
      })
      await sb.from('preferencias').update({ ultimo_resumo_manha: hoje }).eq('user_id', p.user_id)
    }
    if (noite) {
      await avisar(subs, p.user_id, {
        titulo: doDia.length ? `🌙 ${doDia.length} pendente${doDia.length > 1 ? 's' : ''} de hoje` : '🌙 Dia concluído! 🎉',
        corpo: doDia.length ? 'Toque para replanejar para amanhã.' : 'Você zerou as demandas de hoje. Descanse!',
        tag: 'resumo-noite',
      })
      await sb.from('preferencias').update({ ultimo_resumo_noite: hoje }).eq('user_id', p.user_id)
    }
  }

  return Response.json({ ok: true, lembretes: n })
})
