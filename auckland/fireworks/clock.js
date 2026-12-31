// All times are epoch milliseconds. Keep the chosen target fixed while armed.
const dates = new Map()
export function nextMidnight(zone = 'local', nowMs = Date.now()) {
  if (!Number.isFinite(nowMs)) throw new RangeError('Expected an epoch time')
  const tz = zone === 'local' ? Intl.DateTimeFormat().resolvedOptions().timeZone : zone
  if (!tz) return new Date(new Date(nowMs).getFullYear() + 1, 0, 1).getTime()
  let info = dates.get(tz)
  if (!info) {
    // Search the actual year boundary, so fractional offsets and summer time
    // are correct even when the offset today differs from New Year's Eve.
    info = { year: new Intl.DateTimeFormat('en-US-u-ca-gregory-nu-latn', { timeZone: tz, year: 'numeric' }) }
    dates.set(tz, info)
  }
  const thisYear = Number(info.year.format(nowMs))
  if (info.current === thisYear && info.target > nowMs) return info.target
  const jan = Date.UTC(thisYear + 1, 0, 1)
  let lo = Math.max(jan - 86400000, Math.floor(nowMs)), hi = jan + 86400000
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2)
    if (Number(info.year.format(mid)) === thisYear) lo = mid
    else hi = mid
  }
  info.current = thisYear
  info.target = hi
  return hi
}

export function formatCountdown(remainingMs) {
  const t = Math.max(0, Math.ceil(remainingMs / 1000)), days = Math.floor(t / 86400)
  const pad = n => String(n).padStart(2, '0')
  return (days ? days + 'd ' : '') + [Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60].map(pad).join(':')
}

// An optional time check on our own host. It never includes the wish,
// visitor time zone, cookies, referrer or address of the page.
export function createClock() {
  let offset = null, request = 0
  return {
    now: () => Date.now() + (offset ?? 0),
    get source() { return offset === null ? 'device' : 'server' },
    async sync(signal) {
      const id = ++request
      let correction = null
      try {
        if (!/^https?:$/.test(globalThis.location?.protocol)) return false
        const start = Date.now()
        const res = await fetch('/api/fireworks-time', {
          cache: 'no-store', mode: 'same-origin', credentials: 'omit',
          redirect: 'error', referrerPolicy: 'no-referrer', signal
        })
        if (!res.ok || !/^application\/json\b/i.test(res.headers.get('content-type') || '')) return false
        const { now } = await res.json()
        const rtt = Date.now() - start
        if (!Number.isSafeInteger(now) || now < 1577836800000 || now > 4102444800000 ||
            rtt < 0 || rtt > 2000 || id !== request || signal?.aborted) return false
        // The server read is somewhere inside the round trip. The midpoint
        // is an estimate, not a guarantee of synchrony across networks.
        correction = now - start - Math.round(rtt / 2)
        return true
      } catch {
        return false
      } finally {
        if (id === request) offset = correction
      }
    }
  }
}
