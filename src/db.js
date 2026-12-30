import Dexie from 'dexie'

export const db = new Dexie('HabitFlowDB')

db.version(1).stores({
  meta: 'key',
  habits: '++id, name, createdAt',
  logs: '++id, [habitId+date], habitId, date'
})

db.version(2).stores({
  meta: 'key',
  habits: '++id, name, order, createdAt',
  logs: '++id, [habitId+date], habitId, date'
}).upgrade(async tx => {
  const habits = await tx.table('habits').toArray()
  for (let i = 0; i < habits.length; i++) {
    await tx.table('habits').update(habits[i].id, { order: habits[i].order ?? i })
  }
})

// Hash PIN locally (uses Web Crypto on HTTPS/localhost, safe fallback on LAN HTTP)
export async function hashPin(pin) {
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(pin)
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  }

  // Fallback hash for local Wi-Fi testing over plain HTTP (no crypto.subtle)
  let h1 = 0xdeadbeef ^ pin.length
  let h2 = 0x41c6ce57 ^ pin.length
  for (let i = 0; i < pin.length; i++) {
    const ch = pin.charCodeAt(i)
    h1 = Math.imul(h1 ^ ch, 2654435761)
    h2 = Math.imul(h2 ^ ch, 1597334677)
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0')
}


export function getTodayStr() {
  return formatDate(new Date())
}

export function formatDate(d) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getPastDays(count) {
  const days = []
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    days.push({
      date: formatDate(d),
      dayLabel: d.toLocaleDateString('en-US', { weekday: 'narrow' }),
      dayNum: d.getDate()
    })
  }
  return days
}
