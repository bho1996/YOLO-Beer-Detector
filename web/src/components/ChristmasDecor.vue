<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'

const BULB_COLORS = ['#e63946', '#f59e0b', '#16a34a', '#0ea5e9', '#ec4899', '#eab308']
const bulbs = Array.from({ length: 24 }, (_, i) => ({
  color: BULB_COLORS[i % BULB_COLORS.length],
  delay: ((i * 0.27) % 2.1).toFixed(2) + 's',
  dur: (1.6 + (i % 4) * 0.35).toFixed(2) + 's',
}))

const GLYPHS = ['❄', '❅', '•', '❄', '•']
const flakes = Array.from({ length: 22 }, (_, i) => ({
  glyph: GLYPHS[i % GLYPHS.length],
  left: ((i * 23.7) % 100).toFixed(2) + '%',
  size: (10 + (i * 7) % 12) + 'px',
  opacity: (0.38 + ((i * 11) % 30) / 100).toFixed(2),
  dur: (9 + (i * 5) % 10) + 's',
  delay: (-((i * 1.9) % 14)).toFixed(2) + 's',
  drift: ((i % 2 === 0 ? 1 : -1) * (12 + (i * 9) % 24)) + 'px',
}))

interface ReindeerPass {
  id: number
  lane: 'top' | 'bottom'
  dir: 'ltr' | 'rtl'
  offsetPx: number
}

const reindeer = ref<ReindeerPass | null>(null)
let nextTimer: number | undefined
let clearTimer: number | undefined
let passId = 0

function scheduleReindeer(delayMs: number) {
  nextTimer = window.setTimeout(() => {
    const lane: 'top' | 'bottom' = Math.random() < 0.5 ? 'top' : 'bottom'
    const dir: 'ltr' | 'rtl' = Math.random() < 0.5 ? 'ltr' : 'rtl'
    const offsetPx = lane === 'top' ? 54 + Math.round(Math.random() * 34) : 14 + Math.round(Math.random() * 24)
    reindeer.value = { id: ++passId, lane, dir, offsetPx }

    clearTimer = window.setTimeout(() => {
      reindeer.value = null
      // Passaggi rari e casuali: tra 35 e 75 secondi
      scheduleReindeer(35_000 + Math.round(Math.random() * 40_000))
    }, 8800)
  }, delayMs)
}

onMounted(() => {
  // Primo passaggio dopo 6-10s così è subito visibile in preview, poi raro (35-75s)
  scheduleReindeer(6000 + Math.round(Math.random() * 4000))
})

onUnmounted(() => {
  clearTimeout(nextTimer)
  clearTimeout(clearTimer)
})
</script>

<template>
  <div class="xmas-lights" aria-hidden="true">
    <div class="xmas-wire" />
    <span
      v-for="(b, i) in bulbs"
      :key="i"
      class="xmas-bulb"
      :style="{ '--bulb-c': b.color, animationDelay: b.delay, animationDuration: b.dur }"
    />
  </div>

  <div class="xmas-snow" aria-hidden="true">
    <span
      v-for="(f, i) in flakes"
      :key="i"
      class="snowflake"
      :style="{
        left: f.left,
        fontSize: f.size,
        opacity: f.opacity,
        animationDuration: f.dur,
        animationDelay: f.delay,
        '--drift': f.drift,
      }"
    >{{ f.glyph }}</span>
  </div>

  <div
    v-if="reindeer"
    :key="reindeer.id"
    class="xmas-reindeer"
    :class="reindeer.dir"
    :style="reindeer.lane === 'top' ? { top: reindeer.offsetPx + 'px' } : { bottom: reindeer.offsetPx + 'px' }"
    aria-hidden="true"
  >
    <div class="reindeer-bob">
      <svg class="reindeer-svg" viewBox="0 0 210 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <!-- Scia stelline dorate -->
        <circle cx="14" cy="44" r="3" fill="#f59e0b" opacity=".8" />
        <circle cx="28" cy="36" r="2.2" fill="#e63946" opacity=".75" />
        <circle cx="6" cy="34" r="2" fill="#f59e0b" opacity=".6" />
        <!-- Slitta di Babbo Natale -->
        <path d="M26 56 L82 56 C90 56 96 50 96 44" stroke="#b45309" stroke-width="3.5" stroke-linecap="round" />
        <path d="M36 56 L36 46 M74 56 L74 46" stroke="#b45309" stroke-width="3" />
        <path d="M32 30 L50 30 L56 40 L84 40 C86 48 80 50 74 50 L36 50 C30 50 28 42 32 30 Z" fill="#dc2626" stroke="#991b1b" stroke-width="2" />
        <!-- Sacco + Babbo Natale stilizzato -->
        <circle cx="44" cy="27" r="9" fill="#16a34a" />
        <circle cx="60" cy="28" r="8" fill="#dc2626" />
        <circle cx="61" cy="19" r="5.5" fill="#fed7aa" />
        <path d="M55 17 C57 10 66 9 70 15 Z" fill="#dc2626" />
        <circle cx="71" cy="15" r="2.5" fill="#fff" />
        <!-- Redini dorate -->
        <path d="M84 40 Q108 32 132 34" stroke="#d97706" stroke-width="2" stroke-dasharray="3 2" />
        <!-- Renna Rudolph al galoppo -->
        <ellipse cx="152" cy="40" rx="22" ry="11" fill="#8b5a2b" />
        <circle cx="131" cy="37" r="4" fill="#fff" />
        <!-- Zampe al galoppo -->
        <path d="M138 47 L128 62 M146 49 L142 64 M162 48 L172 62 M168 45 L182 56" stroke="#6d431e" stroke-width="4" stroke-linecap="round" />
        <!-- Collo e testa -->
        <path d="M168 35 L178 22 L192 24 C196 26 196 33 190 35 L176 37 Z" fill="#8b5a2b" />
        <!-- Corna -->
        <path d="M179 22 L175 9 M175 14 L169 12 M183 22 L187 8 M185 13 L192 10" stroke="#5c3614" stroke-width="2.6" stroke-linecap="round" />
        <!-- Occhio e naso rosso luminoso di Rudolph -->
        <circle cx="185" cy="26" r="1.8" fill="#111" />
        <circle cx="196" cy="29" r="4.5" fill="#ef4444" />
        <circle cx="196" cy="29" r="8" fill="#ef4444" opacity=".35" />
        <!-- Collare natalizio -->
        <path d="M168 35 L176 38" stroke="#16a34a" stroke-width="4" stroke-linecap="round" />
        <circle cx="174" cy="39" r="2.5" fill="#facc15" />
      </svg>
    </div>
  </div>
</template>
