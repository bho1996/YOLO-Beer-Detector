<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useDataset } from './lib/data'
import { buildView } from './lib/view'
import { romeNow, dayOf, fmtDay, isoDay, dayFromIso, MIN_PER_DAY } from './lib/time'
import { useChristmasTheme } from './lib/theme'
import { useJingleBells } from './lib/jingleBells'
import ChristmasDecor from './components/ChristmasDecor.vue'
import HeroSection from './components/HeroSection.vue'
import MissionControl from './components/MissionControl.vue'
import PotdCard from './components/PotdCard.vue'
import TodayTop from './components/TodayTop.vue'
import LeaderboardsTab from './components/LeaderboardsTab.vue'
import StatsTab from './components/StatsTab.vue'
import NationsTab from './components/NationsTab.vue'
import PlayerTab from './components/PlayerTab.vue'
import HealthTab from './components/HealthTab.vue'
import WeeklyTab from './components/WeeklyTab.vue'
import SurveyResults from './components/SurveyResults.vue'
import SupportFooter from './components/SupportFooter.vue'

const { data, error, lastCheck } = useDataset()

// "adesso" (ora di Roma) che avanza da solo
const now = ref(romeNow())
function surveyWindowOpen(): boolean {
  const iso = isoDay(dayOf(now.value))
  const month = Number(iso.slice(5, 7))
  const day = Number(iso.slice(8, 10))
  return (month === 12 && day >= 25) || (month === 1 && day <= 31)
}
const surveyTabVisible = computed(() => { void now.value; return surveyWindowOpen() })
const { isChristmas, showToggle, urlTheme, toggleChristmas } = useChristmasTheme(now)
const { muted: musicMuted, playing: musicPlaying, needsGesture: musicNeedsGesture, toggleMute } = useJingleBells(isChristmas)
let timer: number | undefined
const tabsNav = ref<HTMLElement | null>(null)
async function focusActiveTab() {
  await nextTick()
  const nav = tabsNav.value
  const active = nav?.querySelector<HTMLElement>('.active')
  if (!nav || !active) return
  nav.scrollTo({ left: active.offsetLeft - nav.clientWidth / 2 + active.offsetWidth / 2, behavior: 'smooth' })
}
onMounted(() => { timer = window.setInterval(() => (now.value = romeNow()), 30_000); focusActiveTab() })
onUnmounted(() => clearInterval(timer))

// ---------- stato da/verso URL (link condivisibili) ----------
const TABS = [
  { id: 'leaderboards', label: '🏆 Leaderboards' },
  { id: 'stats', label: '📊 Stats' },
  { id: 'nations', label: '🌍 Nations' },
  { id: 'player', label: '👤 Player' },
  { id: 'health', label: '🩺 Data Health' },
  { id: 'weekly', label: '📰 Weekly' },
  { id: 'survey', label: '🎁 Group Survey' },
] as const
type TabId = typeof TABS[number]['id']
const params = new URLSearchParams(location.search)
const initialTab = TABS.find(t => t.id === params.get('tab'))?.id ?? 'leaderboards'
const tab = ref<TabId>(initialTab === 'survey' && !surveyWindowOpen() ? 'leaderboards' : initialTab)
const visibleTabs = computed(() => TABS.filter(t => t.id !== 'survey' || surveyTabVisible.value))
watch(surveyTabVisible, (visible) => { if (!visible && tab.value === 'survey') tab.value = 'leaderboards' })
const playerName = ref<string | null>(params.get('player'))
const pinnedDay = ref<number | null>(params.get('date') ? dayFromIso(params.get('date')!) : null)

watch([tab, playerName, pinnedDay], () => {
  const p = new URLSearchParams()
  if (tab.value !== 'leaderboards') p.set('tab', tab.value)
  if (playerName.value && tab.value === 'player') p.set('player', playerName.value)
  if (pinnedDay.value != null) p.set('date', isoDay(pinnedDay.value))
  if (urlTheme) p.set('theme', urlTheme)
  const qs = p.toString()
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname)
})
watch(tab, focusActiveTab)

// ---------- time machine ----------
const firstDay = computed(() => data.value?.rows.length ? data.value.rows[0].day : dayOf(now.value))
const today = computed(() => dayOf(now.value))
const sliderDay = computed({
  get: () => pinnedDay.value ?? today.value,
  set: (d: number) => { pinnedDay.value = d >= today.value ? null : d },
})
const isLive = computed(() => pinnedDay.value == null)
const refT = computed(() => isLive.value ? now.value : pinnedDay.value! * MIN_PER_DAY + MIN_PER_DAY - 1)

const view = computed(() => data.value ? buildView(data.value, refT.value, isLive.value) : null)
watch(view, focusActiveTab)

const playerU = computed(() => {
  if (!data.value || !playerName.value) return null
  const i = data.value.users.findIndex(u => u.name === playerName.value)
  return i >= 0 ? i : null
})
function openPlayer(u: number | null) {
  playerName.value = u == null ? null : data.value!.users[u].name
  tab.value = 'player'
  if (u != null) document.getElementById('tabs')?.scrollIntoView({ behavior: 'smooth' })
}

const updatedAgo = computed(() => {
  if (!data.value) return ''
  const mins = Math.max(0, Math.round((Date.now() / 1000 - data.value.dbUpdatedAt) / 60))
  void now.value; void lastCheck.value  // ricalcola quando passa il tempo
  return mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : `${Math.round(mins / 60)} h ago`
})
</script>

<template>
  <div v-if="!view" class="loading">
    <div>
      <div class="big">🍺</div>
      <p v-if="error">Couldn't load the data ({{ error }}). Retrying automatically…</p>
      <p v-else>Pouring the numbers…</p>
    </div>
  </div>

  <template v-else>
    <ChristmasDecor v-if="isChristmas" />
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand">{{ isChristmas ? '🎄 1M Beers' : '🍻 1M Beers' }}</div>
        <span class="pill" :title="'Database updated ' + updatedAgo">
          <span class="dot" :class="{ off: !isLive }" />{{ isLive ? 'LIVE · updated ' + updatedAgo : 'TIME MACHINE' }}
        </span>
        <button
          v-if="showToggle"
          class="xmas-toggle"
          :title="isChristmas ? 'Disable Christmas theme' : 'Enable Christmas theme'"
          @click="toggleChristmas"
        >
          {{ isChristmas ? '🎄 Xmas ON' : '❄️ Xmas OFF' }}
        </button>
        <button
          v-if="isChristmas"
          class="xmas-toggle"
          :class="{ 'muted-btn': musicMuted }"
          :title="musicMuted ? 'Unmute Jingle Bells' : 'Mute Jingle Bells'"
          @click="toggleMute"
        >
          {{ musicMuted ? '🔇 Muto' : musicPlaying ? '🔔 Jingle Bells' : musicNeedsGesture ? '🔔 Play Jingle Bells' : '🔔 Jingle Bells' }}
        </button>
        <div class="spacer" />
        <div class="timemachine">
          <span class="tm-label">⏳ {{ isLive ? 'Now' : fmtDay(sliderDay) }}</span>
          <input v-model.number="sliderDay" type="range" :min="firstDay" :max="today" step="1" aria-label="Time machine" />
          <button
            class="btn sm tm-back"
            :class="{ 'is-hidden': isLive }"
            :disabled="isLive"
            :tabindex="isLive ? -1 : 0"
            :aria-hidden="isLive"
            @click="pinnedDay = null"
          >Back to live</button>
        </div>
      </div>
    </header>

    <main class="container">
      <div v-if="!isLive" class="banner tt">
        ⏳ Time machine: you're looking at the group as it was at the end of {{ fmtDay(sliderDay) }}.
      </div>

      <HeroSection :v="view" :christmas="isChristmas" :recap-cta="isChristmas" />
      <MissionControl :v="view" />

      <section class="section grid g2">
        <PotdCard :v="view" />
        <TodayTop :v="view" @player="openPlayer" />
      </section>

      <section id="tabs" class="section">
        <nav class="tabs" ref="tabsNav">
          <button v-for="t in visibleTabs" :key="t.id" :class="{ active: tab === t.id }" @click="tab = t.id">{{ t.label }}</button>
        </nav>
        <LeaderboardsTab v-if="tab === 'leaderboards'" :v="view" @player="openPlayer" />
        <StatsTab v-else-if="tab === 'stats'" :v="view" />
        <NationsTab v-else-if="tab === 'nations'" :v="view" />
        <PlayerTab v-else-if="tab === 'player'" :v="view" :player="playerU" @player="openPlayer" />
        <HealthTab v-else-if="tab === 'health'" :v="view" />
        <WeeklyTab v-else-if="tab === 'weekly'" :v="view" />
        <SurveyResults v-else-if="tab === 'survey'" :v="view" />
      </section>

      <SupportFooter :supporters="data?.supporters" />
    </main>
  </template>
</template>
