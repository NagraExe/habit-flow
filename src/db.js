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

// v3: Add status ('done' | 'skipped' | 'missed') to every log
db.version(3).stores({
  meta: 'key',
  habits: '++id, name, order, createdAt',
  logs: '++id, [habitId+date], habitId, date, status'
}).upgrade(async tx => {
  await tx.table('logs').toCollection().modify(log => {
    if (!log.status) log.status = 'done'
  })
})

// Hash PIN locally (uses Web Crypto on HTTPS/localhost, safe fallback on LAN HTTP)
export async function hashPin(pin) {
  if (window.crypto?.subtle) {
    const data = new TextEncoder().encode(pin)
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  }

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

export function formatDate(d) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayStr() {
  return formatDate(new Date())
}

// Build a full Sun–Sat calendar grid for any year/month (0-indexed month)
export function getMonthGrid(year, month) {
  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startWeekday = firstDay.getDay() // 0 = Sunday
  const daysInMonth = lastDay.getDate()

  const cells = []

  // Leading days from previous month
  const prevMonthLastDay = new Date(year, month, 0).getDate()
  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthLastDay - i)
    cells.push({ date: formatDate(d), dayNum: d.getDate(), inMonth: false })
  }

  // Days in current month
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day)
    cells.push({ date: formatDate(d), dayNum: day, inMonth: true })
  }

  // Trailing days to complete the last week row
  const remainder = cells.length % 7
  if (remainder !== 0) {
    const needed = 7 - remainder
    for (let day = 1; day <= needed; day++) {
      const d = new Date(year, month + 1, day)
      cells.push({ date: formatDate(d), dayNum: day, inMonth: false })
    }
  }

  return cells
}

export function getMonthLabel(year, month) {
  return new Date(year, month, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric'
  })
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
