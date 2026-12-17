// Usada pelo avisador do Windows: devolve os alertas enviados depois do último que ele já mostrou.
// Protegida por um token próprio (PC_TOKEN), guardado só no seu PC.
import { createClient } from 'npm:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

function igual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

Deno.serve(async (req) => {
  const token = req.headers.get('x-pc-token') ?? ''
  const esperado = Deno.env.get('PC_TOKEN') ?? ''
  if (!esperado || !igual(token, esperado)) return new Response('proibido', { status: 401 })

  const apos = Number(new URL(req.url).searchParams.get('apos') ?? '')
  let q = sb.from('avisos')
    .select('id,criado_em,titulo,corpo,demanda_id,lembrete_id,token,insistente')
    .order('id')
    .limit(30)
  // primeira consulta (ou estado perdido): só os últimos 2 minutos, para não despejar alertas antigos
  q = Number.isFinite(apos) && apos > 0
    ? q.gt('id', apos).gte('criado_em', new Date(Date.now() - 6 * 3600_000).toISOString())
    : q.gte('criado_em', new Date(Date.now() - 120_000).toISOString())

  const { data, error } = await q
  if (error) return new Response(error.message, { status: 500 })

  let ultimo = Number.isFinite(apos) && apos > 0 ? apos : 0
  if (data?.length) ultimo = Math.max(ultimo, ...data.map((a) => a.id))
  else if (!ultimo) {
    const { data: m } = await sb.from('avisos').select('id').order('id', { ascending: false }).limit(1)
    ultimo = m?.[0]?.id ?? 0
  }
  return Response.json({ ultimo, avisos: data ?? [] })
})
