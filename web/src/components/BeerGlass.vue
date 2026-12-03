<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ pct: number; christmas?: boolean }>()   // 0..1
// livello minimo visibile, altrimenti all'inizio il bicchiere sembra vuoto
const level = computed(() => Math.max(4, Math.min(100, props.pct * 100)))
const bubbles = [12, 28, 44, 61, 77, 88]
</script>

<template>
  <div class="glass" aria-hidden="true">
    <svg v-if="christmas" class="santa-hat" viewBox="0 0 120 90" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M18 66 C26 24, 62 6, 98 28 C82 32, 74 44, 78 66 Z" fill="#e63946" stroke="#9e1b29" stroke-width="2.5" />
      <path d="M30 56 C38 28, 62 18, 86 28" stroke="rgba(255,255,255,.28)" stroke-width="4" stroke-linecap="round" />
      <circle cx="101" cy="30" r="11" fill="#ffffff" stroke="#e5e7eb" stroke-width="2" />
      <rect x="10" y="58" width="76" height="19" rx="9.5" fill="#ffffff" stroke="#e5e7eb" stroke-width="2" />
    </svg>
    <div class="glass-body">
      <div class="glass-fill" :style="{ height: level + '%' }">
        <span v-for="(x, i) in bubbles" :key="i" class="bubble"
              :style="{ left: x + '%', animationDelay: (i * 0.7) + 's', animationDuration: (3 + (i % 3)) + 's' }" />
      </div>
      <div class="glass-foam" :style="{ bottom: `calc(${level}% - 6%)` }" />
      <div class="glass-pct">{{ (pct * 100).toFixed(2) }}%</div>
    </div>
  </div>
</template>
