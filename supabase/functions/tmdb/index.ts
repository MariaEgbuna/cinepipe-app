import { createClient } from 'npm:@supabase/supabase-js@2.120.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.0/cors'

// Websites allowed to call this. The ALLOWED_ORIGINS secret can add more
const ORIGINS = [
  'https://cinepipe-app.vercel.app',
  'http://localhost:5173',
  ...(Deno.env.get('ALLOWED_ORIGINS') ?? '').split(',').map((o) => o.trim()).filter(Boolean),
]

// An error whose message is safe to show in the app
class Refused extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

type Kind = 'movie' | 'series'

// ---------------------------------------------------------------- TMDB

async function tmdb(path: string, params: Record<string, string> = {}) {
  const key = Deno.env.get('TMDB_API_KEY')
  if (!key) throw new Refused('The TMDB_API_KEY secret is not set.', 500)

  const url = new URL(`https://api.themoviedb.org/3${path}`)
  url.search = new URLSearchParams({ ...params, api_key: key, language: 'en-US' }).toString()

  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(15000) })
  } catch {
    throw new Refused('TMDB could not be reached. Try again.', 502)
  }
  if (res.status === 404) throw new Refused('TMDB has nothing with that ID.', 404)
  if (!res.ok) throw new Refused(`TMDB answered with an error (${res.status}).`, 502)
  return await res.json()
}

// "2019-05-30" gives 2019, a blank date gives null
const yearOf = (date?: string | null) => (date ? Number(date.slice(0, 4)) || null : null)

async function search(kind: Kind, query: string) {
  const data = await tmdb(kind === 'movie' ? '/search/movie' : '/search/tv', { query })
  return (data.results ?? []).map((r: any) => ({
    tmdb_id: r.id,
    title: kind === 'movie' ? r.title : r.name,
    year: yearOf(kind === 'movie' ? r.release_date : r.first_air_date),
    poster_path: r.poster_path ?? null,
    overview: r.overview || null,
  }))
}

// The first backdrop is often the poster art again, so take the second one
// without text. With no second one, TMDB's main backdrop stays
const NO_TEXT = { include_image_language: 'null' }
const backdropOf = (d: any) => d.images?.backdrops?.[1]?.file_path ?? d.backdrop_path ?? null

// Every director, as "A & B". Names that don't fit the column (50 characters)
// are left off whole, never cut in half
function directorsOf(crew: any[]) {
  const names: string[] = crew.filter((c) => c.job === 'Director').map((c) => c.name)
  while (names.length > 1 && names.join(' & ').length > 50) names.pop()
  return names.join(' & ').slice(0, 50)
}

// The same rules as add_metadata.py, except that blanks are handled and
// only seasons that have started airing are counted
async function details(kind: Kind, id: number) {
  if (kind === 'movie') {
    const d = await tmdb(`/movie/${id}`, { append_to_response: 'credits,images', ...NO_TEXT })
    const director = directorsOf(d.credits?.crew ?? [])
    return {
      tmdb_id: id,
      title: d.title,
      year: yearOf(d.release_date),
      country: d.production_countries?.[0]?.iso_3166_1 ?? '??',
      extra_info: director || 'Unknown',
      runtime: d.runtime || 0,
      genres: (d.genres ?? []).map((g: any) => g.name),
      overview: (d.overview ?? '').trim() || null,
      poster_path: d.poster_path || null,
      backdrop_path: backdropOf(d),
    }
  }

  const d = await tmdb(`/tv/${id}`, { append_to_response: 'images', ...NO_TEXT })

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' })
  const aired = (d.seasons ?? []).filter(
    (s: any) => s.season_number > 0 && s.air_date && s.air_date <= today,
  )

  const times: number[] = d.episode_run_time ?? []
  const runtime = times.length
    ? Math.trunc(times.reduce((a, b) => a + b, 0) / times.length)
    : d.last_episode_to_air?.runtime || 0

  const statuses: Record<string, string> = {
    'Returning Series': 'Returning',
    'In Production': 'Returning',
    Ended: 'Ended',
    Canceled: 'Cancelled',
  }
  const status = statuses[d.status] ?? 'Returning'
  // A refresh keeps your status when TMDB sends one we don't know
  const known: Record<string, string> = { ...statuses, Planned: 'Returning', Pilot: 'TBD' }
  const statusNow = known[d.status] ?? null
  const over = status === 'Ended' || status === 'Cancelled'
  const platform = d.networks?.[0]?.name ?? d.production_companies?.[0]?.name ?? 'Unknown'

  return {
    tmdb_id: id,
    title: d.name,
    year: yearOf(d.first_air_date),
    country: d.origin_country?.[0] ?? '??',
    extra_info: platform.slice(0, 50), // the column holds 50 characters
    runtime,
    genres: (d.genres ?? []).map((g: any) => g.name),
    overview: (d.overview ?? '').trim() || null,
    poster_path: d.poster_path || null,
    backdrop_path: backdropOf(d),
    status,
    status_now: statusNow,
    completed: over ? yearOf(d.last_air_date) : null,
    seasons: aired.length,
    episodes: aired.reduce((sum: number, s: any) => sum + (s.episode_count || 0), 0),
    // season number -> episodes, to fill in the box when a season is logged
    season_episodes: Object.fromEntries(
      aired.map((s: any) => [s.season_number, s.episode_count || 0]),
    ),
  }
}

// ------------------------------------------------------------- Request

// The database decides what to change. See app.refresh_title
async function refresh(db: any, kind: Kind, id: number) {
  const movie = kind === 'movie'
  const d: any = await details(kind, id)
  const { data, error } = await db.rpc('refresh_title', {
    p_type: movie ? 'Movie' : 'Series',
    p_tmdb_id: id,
    p_year: d.year,
    p_country: d.country,
    p_extra_info: d.extra_info,
    p_runtime: d.runtime,
    p_genres: d.genres,
    p_status: movie ? null : d.status_now,
    p_completed: movie ? null : d.completed,
    p_seasons: movie ? null : d.seasons,
    p_episodes: movie ? null : d.episodes,
    p_synopsis: d.overview,
    p_poster_path: d.poster_path,
    p_backdrop_path: d.backdrop_path,
  })
  if (error) throw new Refused(error.message)
  return data
}

// Returns a database client that acts as the caller, or refuses
async function ownerClient(req: Request) {
  const auth = req.headers.get('Authorization')
  const apikey = req.headers.get('apikey')
  if (!auth || !apikey) throw new Refused('Sign in first.', 401)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, apikey, {
    db: { schema: 'app' },
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await db.rpc('am_i_owner')
  if (error || data !== true) throw new Refused('Not allowed.', 403)
  return db
}

async function handle(req: Request) {
  const db = await ownerClient(req) // before anything else

  const body = await req.json().catch(() => null)
  const { action, type } = body ?? {}
  if (type !== 'movie' && type !== 'series') throw new Refused('Choose movie or series.')

  if (action === 'search') {
    const query = typeof body.query === 'string' ? body.query.trim() : ''
    if (!query || query.length > 100) throw new Refused('Type a name to search for.')
    return { results: await search(type, query) }
  }

  const id = body.tmdb_id
  if (!Number.isInteger(id) || id <= 0) throw new Refused('A TMDB ID is needed.')

  if (action === 'details') return { details: await details(type, id) }
  if (action === 'refresh') return refresh(db, type, id)
  if (action !== 'add') throw new Refused('Unknown action.')

  const movie = type === 'movie'
  if (movie && typeof body.seen !== 'boolean') throw new Refused('Say whether you have seen it.')
  const before = body.seasons_before ?? 0
  if (!movie && (!Number.isInteger(before) || before < 0)) {
    throw new Refused('Seasons watched before must be 0 or more.')
  }

  // Only the ID and your answer come from the app. The rest is from TMDB
  const d: any = await details(type, id)
  const { data, error } = await db.rpc('add_title', {
    p_type: movie ? 'Movie' : 'Series',
    p_tmdb_id: id,
    p_title: d.title,
    p_year: d.year,
    p_country: d.country,
    p_extra_info: d.extra_info,
    p_runtime: d.runtime,
    p_genres: d.genres,
    p_status: movie ? null : d.status,
    p_completed: movie ? null : d.completed,
    p_seasons: movie ? null : d.seasons,
    p_episodes: movie ? null : d.episodes,
    p_seasons_pre_log: movie ? 0 : before,
    p_watched_pre_log: movie ? body.seen : false,
    p_synopsis: d.overview,
    p_poster_path: d.poster_path,
    p_backdrop_path: d.backdrop_path,
  })
  if (error) throw new Refused(error.message)
  return data
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin')
  const allowed = !origin || ORIGINS.includes(origin)
  const headers: Record<string, string> = { ...corsHeaders, Vary: 'Origin' }
  delete headers['Access-Control-Allow-Origin']
  if (origin && allowed) headers['Access-Control-Allow-Origin'] = origin

  const reply = (body: unknown, status = 200) =>
    Response.json(body, { status, headers })

  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (!allowed) return reply({ error: 'This website is not allowed.' }, 403)
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405)

  try {
    return reply(await handle(req))
  } catch (err) {
    if (err instanceof Refused) return reply({ error: err.message }, err.status)
    console.error(err)
    return reply({ error: 'Something went wrong. Nothing was saved.' }, 500)
  }
})
