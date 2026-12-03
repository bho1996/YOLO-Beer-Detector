import { computed, ref, watchEffect, type Ref } from 'vue'

/**
 * Ritorna true se la data (in fuso Europe/Rome) ricade tra il 24 dicembre e il 6 gennaio inclusi.
 */
export function isChristmasDate(date: Date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date)
  const month = Number(parts.find(p => p.type === 'month')?.value)
  const day = Number(parts.find(p => p.type === 'day')?.value)
  return (month === 12 && day >= 24) || (month === 1 && day <= 6)
}

function seasonStorageKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: 'numeric',
  }).formatToParts(date)
  const year = Number(parts.find(p => p.type === 'year')?.value)
  const month = Number(parts.find(p => p.type === 'month')?.value)
  // Dicembre 2026 e Gennaio 2027 condividono la stessa stagione natalizia "2026"
  const seasonYear = month === 1 ? year - 1 : year
  return `beers_xmas_pref_${seasonYear}`
}

export function useChristmasTheme(nowTick?: Ref<number>) {
  const params = new URLSearchParams(location.search)
  const rawParam = params.get('theme')?.toLowerCase() ?? null
  const urlTheme = rawParam === 'christmas' || rawParam === 'default' ? rawParam : null

  const storageKey = seasonStorageKey()
  let saved: 'on' | 'off' | null = null
  try {
    const v = localStorage.getItem(storageKey)
    if (v === 'on' || v === 'off') saved = v
  } catch { /* localStorage non disponibile */ }

  const userOverride = ref<'on' | 'off' | null>(urlTheme ? null : saved)

  const inSeason = computed(() => {
    void nowTick?.value
    return isChristmasDate(new Date())
  })

  const isChristmas = computed(() => {
    if (userOverride.value === 'on') return true
    if (userOverride.value === 'off') return false
    if (urlTheme === 'christmas') return true
    if (urlTheme === 'default') return false
    return inSeason.value
  })

  const showToggle = computed(() => inSeason.value || urlTheme !== null)

  function toggleChristmas() {
    const next: 'on' | 'off' = isChristmas.value ? 'off' : 'on'
    userOverride.value = next
    if (inSeason.value) {
      try { localStorage.setItem(storageKey, next) } catch { /* ignore */ }
    }
  }

  watchEffect(() => {
    document.documentElement.classList.toggle('theme-christmas', isChristmas.value)
  })

  return { isChristmas, inSeason, showToggle, urlTheme, toggleChristmas }
}
