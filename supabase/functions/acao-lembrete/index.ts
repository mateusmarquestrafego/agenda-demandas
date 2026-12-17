// Recebe os cliques nos botões da notificação ("Concluir" / "Adiar") sem precisar abrir o app.
import { createClient } from 'npm:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type',
}

function proxima(iso: string, rec: string) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0)
  const d = new Date(iso)
  const passo = () => {
    if (rec === 'diaria') d.setDate(d.getDate() + 1)
    else if (rec === 'semanal') d.setDate(d.getDate() + 7)
    else if (rec === 'mensal') d.setMonth(d.getMonth() + 1)
    else if (rec === 'dias_uteis') { do d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6) }
  }
  passo()
  for (let i = 0; d < hoje && i < 400; i++) passo()
  return d.toISOString()
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const { id, token, acao } = await req.json().catch(() => ({}))
  if (!id || !token) return new Response('dados inválidos', { status: 400, headers: CORS })

  const { data: l } = await sb.from('lembretes').select('*').eq('id', id).eq('token', token).maybeSingle()
  if (!l) return new Response('não encontrado', { status: 404, headers: CORS })

  if (acao === 'adiar') {
    await sb.from('lembretes').update({
      quando: new Date(Date.now() + 10 * 60_000).toISOString(), enviado_em: null, confirmado: false,
    }).eq('id', id)
  } else if (acao === 'concluir') {
    const { data: d } = await sb.from('demandas').select('*').eq('id', l.demanda_id).single()
    if (d && d.status !== 'feito') {
      await sb.from('demandas').update({ status: 'feito', concluida_em: new Date().toISOString() }).eq('id', d.id)
      await sb.from('lembretes').update({ confirmado: true }).eq('demanda_id', d.id)
      // repetição
      if (d.recorrencia && (d.prazo || d.inicio)) {
        const { data: lems } = await sb.from('lembretes').select('*').eq('demanda_id', d.id)
        const prazo = d.prazo ? proxima(d.prazo, d.recorrencia) : null
        const inicio = d.inicio ? proxima(d.inicio, d.recorrencia) : null
        const delta = new Date((inicio ?? prazo)!).getTime() - new Date(d.inicio ?? d.prazo).getTime()
        const novoId = crypto.randomUUID()
        await sb.from('demandas').insert({
          ...d, id: novoId, status: 'a_fazer', concluida_em: null, criada_em: new Date().toISOString(), prazo, inicio,
          subtarefas: (d.subtarefas ?? []).map((s: any) => ({ ...s, id: crypto.randomUUID(), feito: false })),
        })
        if (lems?.length)
          await sb.from('lembretes').insert(lems.map((x: any) => ({
            user_id: x.user_id, demanda_id: novoId, insistente: x.insistente, intervalo_min: x.intervalo_min,
            quando: new Date(new Date(x.quando).getTime() + delta).toISOString(),
          })))
      }
    }
  } else {
    await sb.from('lembretes').update({ confirmado: true }).eq('id', id)
  }
  return Response.json({ ok: true }, { headers: CORS })
})
