export function formatDuration(seconds: number): string {
  if (seconds < 60) return '1 min'

  const hours = Math.floor(seconds / 3600)
  const mins = Math.round((seconds % 3600) / 60)

  if (hours === 0) return `${mins} min${mins !== 1 ? 's' : ''}`
  if (mins === 0) return `${hours} hr${hours !== 1 ? 's' : ''}`
  return `${hours} hr${hours !== 1 ? 's' : ''} ${mins} min${mins !== 1 ? 's' : ''}`
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`
  const km = meters / 1000
  return `${km < 10 ? km.toFixed(1) : Math.round(km)} km`
}
