import { onUnmounted, ref, watch, type Ref } from 'vue'

const MUTE_KEY = 'beers_xmas_music_muted'

// Frequenze (Hz) per Jingle Bells in Do maggiore (ottava 5/6 stile carillon natalizio)
const N: Record<string, number> = {
  G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00,
  R: 0,
}

// [nota, durata in quarti] — ritornello completo di Jingle Bells
const MELODY: [string, number][] = [
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1],
  ['D5', 2], ['G5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['E5', 1], ['E5', 2],
  ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5],
  ['E5', 4],
  ['F5', 1], ['F5', 1], ['F5', 1.5], ['F5', 0.5],
  ['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5],
  ['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1],
  ['C5', 4], ['R', 2],
]

const BEAT_MS = 270

export function useJingleBells(active: Ref<boolean>) {
  let savedMuted = false
  try { savedMuted = localStorage.getItem(MUTE_KEY) === '1' } catch { /* ignore */ }

  const muted = ref(savedMuted)
  const playing = ref(false)
  const needsGesture = ref(false)

  let ctx: AudioContext | null = null
  let timer: number | null = null
  let step = 0
  let gestureBound = false

  function playBell(freq: number, durSec: number) {
    if (!ctx || freq <= 0) return
    const now = ctx.currentTime
    // Carillon caldo: fondamentale + seconda armonica soffice
    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()
    osc1.type = 'triangle'
    osc2.type = 'sine'
    osc1.frequency.setValueAtTime(freq, now)
    osc2.frequency.setValueAtTime(freq * 2, now)

    const g2 = ctx.createGain()
    g2.gain.setValueAtTime(0.18, now)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.018)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.22, durSec * 0.95))

    osc1.connect(gain)
    osc2.connect(g2)
    g2.connect(gain)
    gain.connect(ctx.destination)

    osc1.start(now)
    osc2.start(now)
    const stopAt = now + Math.max(0.25, durSec)
    osc1.stop(stopAt)
    osc2.stop(stopAt)
  }

  function scheduleNext() {
    if (!playing.value || muted.value || !active.value) return
    const [note, beats] = MELODY[step]
    const durMs = beats * BEAT_MS
    playBell(N[note] ?? 0, durMs / 1000)
    step = (step + 1) % MELODY.length
    timer = window.setTimeout(scheduleNext, durMs)
  }

  function stopLoop() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
    playing.value = false
  }

  function unbindGesture() {
    if (!gestureBound) return
    gestureBound = false
    window.removeEventListener('pointerdown', onFirstGesture)
    window.removeEventListener('keydown', onFirstGesture)
  }

  function onFirstGesture() {
    unbindGesture()
    if (active.value && !muted.value) void start()
  }

  function bindGesture() {
    if (gestureBound) return
    gestureBound = true
    window.addEventListener('pointerdown', onFirstGesture, { once: true, passive: true })
    window.addEventListener('keydown', onFirstGesture, { once: true, passive: true })
  }

  async function start() {
    if (!active.value || muted.value || playing.value) return
    if (typeof window === 'undefined') return
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    if (!ctx) ctx = new AudioCtx()
    try {
      if (ctx.state === 'suspended') await ctx.resume()
    } catch { /* autoplay blocked */ }
    if (ctx.state !== 'running') {
      needsGesture.value = true
      bindGesture()
      return
    }
    needsGesture.value = false
    unbindGesture()
    playing.value = true
    scheduleNext()
  }

  function toggleMute() {
    if (needsGesture.value && !muted.value) {
      void start()
      return
    }
    muted.value = !muted.value
    try { localStorage.setItem(MUTE_KEY, muted.value ? '1' : '0') } catch { /* ignore */ }
    if (muted.value) {
      stopLoop()
      unbindGesture()
      needsGesture.value = false
    } else if (active.value) {
      step = 0
      void start()
    }
  }

  watch(active, (isOn) => {
    if (isOn && !muted.value) {
      step = 0
      void start()
    } else {
      stopLoop()
      unbindGesture()
      needsGesture.value = false
    }
  }, { immediate: true })

  onUnmounted(() => {
    stopLoop()
    unbindGesture()
    if (ctx) { void ctx.close(); ctx = null }
  })

  return { muted, playing, needsGesture, toggleMute }
}
