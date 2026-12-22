<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { View } from '../lib/view'
import { dayFromIso, dayOf, fmt, fmtDay, isoDay, romeNow } from '../lib/time'
import { CONFIG } from '../config'

const props = defineProps<{ v: View }>()

const rawApi = new URLSearchParams(location.search).get('api')
const API_BASE = rawApi && /^https?:\/\//i.test(rawApi) ? rawApi.replace(/\/+$/, '') : 'https://api.nas-casa.win'

interface Status {
  season: string
  phase: string
  responses: number
  results_available: boolean
}
interface Results {
  season: string
  counts: Record<string, Record<string, number>>
  other: Record<string, string[]>
  dates: string[]
  responses: number
}

const CHOICE_QUESTIONS = [
  { id: 'xmas_beer', title: "What's in your glass at Christmas dinner?" },
  { id: 'nye_toast', title: "New Year's Eve toast?" },
  { id: 'fav_style', title: 'Your all-time style?' },
  { id: 'strength', title: 'Preferred strength?' },
  { id: 'temperature', title: 'Best served?' },
  { id: 'brewery', title: 'Favourite brewery?' },
  { id: 'place', title: 'Where do you drink most?' },
  { id: 'pairing', title: 'Best food pairing?' },
  { id: 'luis', title: 'Bring Luis back?' },
  { id: 'ryan', title: "Were you at Ryan's Marathon?" },
]

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'have', 'has', 'was', 'were', 'are', 'is', 'be', 'been',
  'but', 'not', 'you', 'your', 'our', 'their', 'its', 'from', 'into', 'just', 'more', 'very', 'all', 'any',
  'about', 'would', 'could', 'should', 'will', 'cant', 'dont', 'one', 'get', 'got', 'make',
  'cheers', 'group', 'guys', 'people', 'beer', 'beers', 'birra', 'birre', 'per', 'con', 'che', 'una',
  'nella', 'del', 'della', 'sono', 'sempre', 'molto', 'tanti', 'tante', 'grazie', 'ragazzi',
])

const status = ref<Status | null>(null)
const results = ref<Results | null>(null)
const error = ref('')
const loading = ref(true)
const nowTick = ref(romeNow())
let countdownTimer: number | undefined

const season = computed(() => {
  void props.v.refT
  const iso = isoDay(dayOf(romeNow()))
  const year = Number(iso.slice(0, 4))
  return Number(iso.slice(5, 7)) === 1 ? year - 1 : year
})

function fetchJson<T>(path: string): Promise<T> {
  return fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' } }).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return res.json() as Promise<T>
  })
}

async function load() {
  loading.value = true
  error.value = ''
  results.value = null
  try {
    const s = await fetchJson<Status>(`/status?season=${encodeURIComponent(season.value)}`)
    status.value = s
    if (s.results_available) {
      results.value = await fetchJson<Results>(`/results?season=${encodeURIComponent(season.value)}`)
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'unknown error'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  countdownTimer = window.setInterval(() => { nowTick.value = romeNow() }, 30_000)
})
onUnmounted(() => clearInterval(countdownTimer))
watch(season, load)

const countdown = computed(() => {
  void nowTick.value
  const deadline = Math.floor(Date.UTC(season.value + 1, 0, 7) / 60000)
  const left = deadline - nowTick.value
  if (left <= 0) return null
  const days = Math.floor(left / 1440)
  const hours = Math.floor((left % 1440) / 60)
  const mins = left % 60
  return { days, hours, mins }
})

const identity = computed(() => {
  const counts = results.value?.counts ?? {}
  const top = (id: string) => Object.entries(counts[id] ?? {}).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  const article = (w: string) => (/^[aeiou]/i.test(w) ? 'an' : 'a')
  const glass = top('xmas_beer')
  const style = top('fav_style')
  const temp = top('temperature')
  const strength = top('strength')
  const brew = top('brewery')
  const parts: string[] = []
  if (glass) parts.push(`${article(glass)} ${glass} at the holiday table`)
  if (style) parts.push(`${article(style)} ${style} soul`)
  if (temp) parts.push(`served ${temp.toLowerCase()}`)
  if (strength) parts.push(`around ${strength.toLowerCase()}`)
  if (brew) parts.push(`loyal to ${brew}`)
  return parts.length ? `The group is ${parts.join(', ')}.` : 'The group is still writing its beer DNA.'
})

const bars = computed(() => {
  const counts = results.value?.counts ?? {}
  const total = Math.max(1, results.value?.responses ?? 0)
  return CHOICE_QUESTIONS.map((q) => ({
    ...q,
    rows: Object.entries(counts[q.id] ?? {})
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({ label, count, pct: Math.min(100, count / total * 100) })),
  })).filter((q) => q.rows.length)
})

const eta = computed(() => {
  const v = props.v
  let last30 = 0
  for (let d = v.refDay - 29; d <= v.refDay; d++) last30 += v.sumDay(d)
  last30 /= 30
  if (last30 <= 0) return null
  const days = Math.ceil((CONFIG.goal - v.total) / last30)
  return { day: v.refDay + days, date: fmtDay(v.refDay + days) }
})

const guesses = computed(() => {
  const e = eta.value
  const days = (results.value?.dates ?? []).map(dayFromIso).filter((d) => Number.isFinite(d))
  if (!e || !days.length) return null
  const sorted = [...days].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const med = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  const avg = Math.round(days.reduce((a, b) => a + b, 0) / days.length)
  const closest = days.reduce((best, d) => (Math.abs(d - e.day) < Math.abs(best - e.day) ? d : best), days[0])
  const diffMonths = (med - e.day) / 30.4375
  const verdict = Math.abs(diffMonths) < 1
    ? 'right on the money'
    : diffMonths < 0
      ? `${fmt(Math.abs(diffMonths), 1)} months early`
      : `${fmt(diffMonths, 1)} months late`
  return {
    count: days.length,
    med: fmtDay(med),
    avg: fmtDay(avg),
    min: fmtDay(sorted[0]),
    max: fmtDay(sorted[sorted.length - 1]),
    closest: fmtDay(closest),
    verdict,
  }
})

const cloud = computed(() => {
  const freq = new Map<string, number>()
  for (const list of Object.values(results.value?.other ?? {})) {
    for (const raw of list) {
      String(raw).toLowerCase()
        .replace(/[^\p{L}\p{N}\s']/gu, ' ')
        .split(/\s+/)
        .map((w) => w.replace(/^'+|'+$/g, ''))
        .filter((w) => w.length >= 3 && !STOPWORDS.has(w) && !/^\d+$/.test(w))
        .forEach((w) => freq.set(w, (freq.get(w) ?? 0) + 1))
    }
  }
  const words = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 32)
  const max = words[0]?.[1] ?? 1
  return words.map(([word, count]) => ({ word, count, size: 14 + Math.round(count / max * 26) }))
})
</script>

<template>
  <section class="section">
    <h2 class="section-title">🎁 Group Survey · {{ season }}</h2>

    <div v-if="loading" class="card">Opening the results envelope…</div>

    <div v-else-if="error" class="card">
      <p class="muted">Could not reach the survey service ({{ error }}).</p>
      <button class="btn sm" type="button" @click="load">Retry</button>
    </div>

    <template v-else-if="results">
      <div class="card intro">
        <div class="kicker">THE GROUP'S BEER DNA</div>
        <h3>{{ fmt(results.responses) }} anonymous answers</h3>
        <p class="muted">No names, no phone numbers — just the group.</p>
      </div>

      <div class="card identity">{{ identity }}</div>

      <div class="card">
        <h3>How we answered</h3>
        <div v-for="q in bars" :key="q.id" class="qblock">
          <div class="qtitle">{{ q.title }}</div>
          <div v-for="row in q.rows" :key="row.label" class="brow">
            <span class="blabel" :title="row.label">{{ row.label }}</span>
            <span class="btrack"><span class="bfill" :style="{ width: row.pct + '%' }" /></span>
            <span class="bcount">{{ row.count }}</span>
          </div>
        </div>
      </div>

      <div class="card">
        <h3>When will we hit 1M?</h3>
        <p v-if="eta">Tracker ETA (last-30-days pace): <b>{{ eta.date }}</b></p>
        <template v-if="guesses">
          <p>
            Group median <b>{{ guesses.med }}</b> · average <b>{{ guesses.avg }}</b> ·
            {{ fmt(guesses.count) }} guesses · range {{ guesses.min }} → {{ guesses.max }} ·
            closest <b>{{ guesses.closest }}</b>
          </p>
          <p class="callout">The group is {{ guesses.verdict }} against the live ETA (median).</p>
        </template>
        <p v-else class="muted">No date guesses yet.</p>
      </div>

      <div class="card">
        <h3>What we said</h3>
        <div class="cloud">
          <span
            v-for="w in cloud"
            :key="w.word"
            :style="{ '--fs': w.size + 'px' }"
            :title="w.count + ' mentions'"
          >{{ w.word }}</span>
          <span v-if="!cloud.length" class="muted">No free-text answers yet.</span>
        </div>
      </div>
    </template>

    <div v-else class="card">
      <h3>Results drop on 7 January</h3>
      <p v-if="countdown" class="countdown">
        ⏳ Results in <b>{{ countdown.days }}d {{ countdown.hours }}h {{ countdown.mins }}m</b>
      </p>
      <p class="muted">
        {{ fmt(status?.responses ?? 0) }} {{ status?.responses === 1 ? 'person has' : 'people have' }} answered so far.
        The full breakdown will appear right here on 7 January.
      </p>
    </div>
  </section>
</template>

<style scoped>
.kicker {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: var(--amber);
  margin-bottom: 6px;
}
.intro,
.identity { margin-bottom: 14px; }
.intro h3 { margin: 0 0 4px; font-size: 22px; }
.intro p { margin: 0; }
.identity {
  font-size: clamp(18px, 2.6vw, 25px);
  font-weight: 700;
  line-height: 1.35;
  border-color: rgba(255, 176, 46, 0.4);
}
.card > h3 { margin: 0 0 12px; }
.qblock { margin-top: 16px; }
.qtitle { font-weight: 700; margin-bottom: 6px; }
.brow {
  display: grid;
  grid-template-columns: 140px 1fr 42px;
  gap: 10px;
  align-items: center;
  font-size: 13px;
  margin: 5px 0;
}
.blabel { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.btrack {
  height: 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.bfill {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--amber2), var(--amber));
}
.bcount { color: var(--amber); text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; }
.callout { color: var(--amber); font-weight: 700; }
.countdown { color: var(--amber); font-weight: 700; margin: 4px 0 8px; }
.cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
  align-items: baseline;
  justify-content: center;
  padding: 16px 4px;
}
.cloud span { color: var(--amber); font-weight: 800; line-height: 1.1; font-size: min(var(--fs), 30px); overflow-wrap: anywhere; }
@media (max-width: 640px) {
  .card { padding: 14px; }
  .intro h3 { font-size: 19px; }
  .identity { font-size: 18px; line-height: 1.4; }
  .qtitle { font-size: 13px; line-height: 1.35; }
  .brow {
    grid-template-columns: 1fr auto;
    grid-template-areas: "label count" "track track";
    gap: 5px 8px;
    margin: 9px 0;
    font-size: 13px;
  }
  .blabel { grid-area: label; white-space: normal; overflow: visible; text-overflow: clip; line-height: 1.3; }
  .btrack { grid-area: track; width: 100%; height: 9px; }
  .bcount { grid-area: count; }
  .cloud { gap: 8px 12px; padding: 12px 0; }
  .cloud span { font-size: min(var(--fs), 22px); }
}
</style>
