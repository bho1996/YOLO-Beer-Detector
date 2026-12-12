export interface Col {
  key: string
  label: string
  num?: boolean
  fmt?: (v: any, row: any) => string
  sortVal?: (row: any) => number | string
  tdClass?: (row: any) => string
  title?: (row: any) => string
}

const MEDALS = ['🥇', '🥈', '🥉']

export const lbCols = (showUploads = false): Col[] => [
  { key: 'rank', label: '#', fmt: (r: number) => MEDALS[r - 1] ?? String(r) },
  { key: 'delta', label: '↕', num: true, fmt: (d: number) => d > 0 ? `↑${d}` : d < 0 ? `↓${-d}` : '–' },
  { key: 'name', label: 'Drinker',
    fmt: (n: string, row: any) => `${row.flag}  ${n}${row.supporter ? ' 🍺' : ''}`,
    tdClass: (row: any) => row.left ? 'member-left' : '',
    title: (row: any) => row.left ? 'No longer in the group' : undefined as unknown as string },
  { key: 'score', label: 'Score', num: true },
  { key: 'pints', label: '🍺 Pints', num: true },
  { key: 'downs', label: '🎬 Downs (×5)', num: true },
  ...(showUploads ? [{ key: 'uploads', label: 'Uploads', num: true }] : []),
]
