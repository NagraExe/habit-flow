import { useEffect, useState } from 'react'
import {
  db,
  hashPin,
  getTodayStr,
  getPastDays,
  getMonthGrid,
  getMonthLabel,
  formatDate
} from './db'
import {
  Check,
  X,
  Minus,
  Plus,
  Trash2,
  Lock,
  BarChart3,
  CalendarCheck,
  Flame,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Settings,
  ShieldCheck,
  RotateCcw
} from 'lucide-react'

const COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ec4899', '#06b6d4']
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

export default function App() {
  const [hasPin, setHasPin] = useState(null)
  const [unlocked, setUnlocked] = useState(false)
  const [username, setUsername] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  // Preferences
  const [requirePinOnLoad, setRequirePinOnLoad] = useState(true)
  const [showStreaks, setShowStreaks] = useState(true)

  const [tab, setTab] = useState('today')
  const [habits, setHabits] = useState([])
  const [allLogs, setAllLogs] = useState([])
  const [newHabit, setNewHabit] = useState('')

  // Habit Detail Calendar Modal State
  const now = new Date()
  const [selectedHabitId, setSelectedHabitId] = useState(null)
  const [viewYear, setViewYear] = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())

  // Settings tab states
  const [settingsAuthPin, setSettingsAuthPin] = useState('')
  const [settingsAuthorized, setSettingsAuthorized] = useState(false)
  const [settingsMsg, setSettingsMsg] = useState({ type: '', text: '' })
  const [editName, setEditName] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmNewPin, setConfirmNewPin] = useState('')

  const today = getTodayStr()
  const weekDays = getPastDays(7)

  useEffect(() => {
    async function init() {
      const savedPin = await db.meta.get('pinHash')
      const savedName = await db.meta.get('username')
      const savedReqPin = await db.meta.get('requirePinOnLoad')
      const savedShowStreaks = await db.meta.get('showStreaks')

      const pinExists = !!savedPin
      setHasPin(pinExists)
      if (savedName?.value) {
        setUsername(savedName.value)
        setEditName(savedName.value)
      }

      const reqPin = savedReqPin ? savedReqPin.value : true
      setRequirePinOnLoad(reqPin)
      if (savedShowStreaks !== undefined) setShowStreaks(savedShowStreaks.value)

      if (pinExists && !reqPin) setUnlocked(true)
      if (navigator.storage?.persist) navigator.storage.persist()
    }
    init()
  }, [])

  useEffect(() => {
    if (unlocked) loadData()
  }, [unlocked])

  useEffect(() => {
    if (tab !== 'settings') {
      setSettingsAuthorized(false)
      setSettingsAuthPin('')
      setSettingsMsg({ type: '', text: '' })
      setNewPin('')
      setConfirmNewPin('')
    }
  }, [tab])

  async function loadData() {
    const h = await db.habits.orderBy('order').toArray()
    const logs = await db.logs.toArray()
    setHabits(h)
    setAllLogs(logs)
  }

  function getStatus(habitId, dateStr) {
    const log = allLogs.find(l => l.habitId === habitId && l.date === dateStr)
    return log ? log.status || 'done' : null
  }

  async function setHabitStatus(habitId, dateStr, status) {
    const existing = await db.logs.where({ habitId, date: dateStr }).first()
    if (!status) {
      if (existing) await db.logs.delete(existing.id)
    } else if (existing) {
      await db.logs.update(existing.id, { status })
    } else {
      await db.logs.add({ habitId, date: dateStr, status })
    }
    loadData()
  }

  // Toggle Done / Clear for Today checkbox
  async function toggleDoneToday(habitId) {
    const current = getStatus(habitId, today)
    await setHabitStatus(habitId, today, current === 'done' ? null : 'done')
  }

  // Toggle Skip / Clear for Today skip button
  async function toggleSkipToday(habitId) {
    const current = getStatus(habitId, today)
    await setHabitStatus(habitId, today, current === 'skipped' ? null : 'skipped')
  }

  // Cycle status in the Habit Details calendar: none -> done -> skipped -> missed -> none
  async function cycleDateStatus(habitId, dateStr) {
    const current = getStatus(habitId, dateStr)
    const next =
      current === null
        ? 'done'
        : current === 'done'
        ? 'skipped'
        : current === 'skipped'
        ? 'missed'
        : null
    await setHabitStatus(habitId, dateStr, next)
  }

  function changeMonth(delta) {
    const d = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
  }

  function openHabitDetails(habitId) {
    const d = new Date()
    setViewYear(d.getFullYear())
    setViewMonth(d.getMonth())
    setSelectedHabitId(habitId)
  }

  async function handlePinSubmit(e) {
    e.preventDefault()
    if (!hasPin && !nameInput.trim()) {
      setPinError('Enter your name')
      return
    }
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError('Enter exactly 4 digits')
      return
    }

    const hashed = await hashPin(pinInput)
    if (!hasPin) {
      await db.meta.put({ key: 'pinHash', value: hashed })
      await db.meta.put({ key: 'username', value: nameInput.trim() })
      setUsername(nameInput.trim())
      setEditName(nameInput.trim())
      setHasPin(true)
      setUnlocked(true)
      setPinInput('')
      setPinError('')
    } else {
      const saved = await db.meta.get('pinHash')
      if (saved.value === hashed) {
        if (!username && nameInput.trim()) {
          await db.meta.put({ key: 'username', value: nameInput.trim() })
          setUsername(nameInput.trim())
          setEditName(nameInput.trim())
        }
        setUnlocked(true)
        setPinInput('')
        setPinError('')
      } else {
        setPinError('Wrong PIN')
        setPinInput('')
      }
    }
  }

  async function addHabit(e) {
    e.preventDefault()
    if (!newHabit.trim()) return
    const color = COLORS[habits.length % COLORS.length]
    const nextOrder = habits.length ? Math.max(...habits.map(h => h.order ?? 0)) + 1 : 0
    await db.habits.add({
      name: newHabit.trim(),
      color,
      order: nextOrder,
      createdAt: today
    })
    setNewHabit('')
    loadData()
  }

  async function moveHabit(index, direction) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= habits.length) return
    const current = habits[index]
    const target = habits[targetIndex]
    await db.habits.update(current.id, { order: target.order ?? targetIndex })
    await db.habits.update(target.id, { order: current.order ?? index })
    loadData()
  }

  async function deleteHabit(id) {
    await db.habits.delete(id)
    await db.logs.where('habitId').equals(id).delete()
    if (selectedHabitId === id) setSelectedHabitId(null)
    loadData()
  }

  // Skipped days keep the streak alive without incrementing it
  function getStreak(habitId) {
    let streak = 0
    const d = new Date()
    for (let i = 0; i < 3650; i++) {
      const str = formatDate(d)
      const status = getStatus(habitId, str)
      if (status === 'done') {
        streak++
        d.setDate(d.getDate() - 1)
      } else if (status === 'skipped') {
        d.setDate(d.getDate() - 1)
      } else if (str === today) {
        d.setDate(d.getDate() - 1)
      } else {
        break
      }
    }
    return streak
  }

  function getMonthPercentage(habitId, year, month) {
    const grid = getMonthGrid(year, month).filter(c => c.inMonth && c.date <= today)
    let done = 0
    let counted = 0
    for (const c of grid) {
      const s = getStatus(habitId, c.date)
      if (s === 'skipped') continue
      if (s === 'done') {
        done++
        counted++
      } else if (s === 'missed') {
        counted++
      }
    }
    if (counted === 0) return 0
    return Math.round((done / counted) * 100)
  }

  // Settings Handlers
  async function authorizeSettings(e) {
    e.preventDefault()
    if (!/^\d{4}$/.test(settingsAuthPin)) {
      setSettingsMsg({ type: 'error', text: 'Enter your 4-digit PIN.' })
      return
    }
    const saved = await db.meta.get('pinHash')
    const hashed = await hashPin(settingsAuthPin)
    if (saved?.value === hashed) {
      setSettingsAuthorized(true)
      setEditName(username)
      setSettingsAuthPin('')
      setSettingsMsg({ type: 'ok', text: 'Authorized. You can edit your profile and PIN below.' })
    } else {
      setSettingsAuthPin('')
      setSettingsMsg({ type: 'error', text: 'Incorrect PIN.' })
    }
  }

  async function saveProfileName(e) {
    e.preventDefault()
    if (!editName.trim()) {
      setSettingsMsg({ type: 'error', text: 'Name cannot be empty.' })
      return
    }
    await db.meta.put({ key: 'username', value: editName.trim() })
    setUsername(editName.trim())
    setSettingsMsg({ type: 'ok', text: 'Name updated.' })
  }

  async function saveNewPin(e) {
    e.preventDefault()
    if (!/^\d{4}$/.test(newPin)) {
      setSettingsMsg({ type: 'error', text: 'New PIN must be exactly 4 digits.' })
      return
    }
    if (newPin !== confirmNewPin) {
      setSettingsMsg({ type: 'error', text: 'New PINs do not match.' })
      return
    }
    const hashed = await hashPin(newPin)
    await db.meta.put({ key: 'pinHash', value: hashed })
    setNewPin('')
    setConfirmNewPin('')
    setSettingsMsg({ type: 'ok', text: 'PIN changed successfully.' })
  }

  async function toggleSetting(key, value, setter) {
    setter(value)
    await db.meta.put({ key, value })
  }

  async function resetAllData() {
    const confirmed = window.confirm(
      'This permanently deletes all habits, logs, your name, and your PIN from this device. Continue?'
    )
    if (!confirmed) return
    await db.habits.clear()
    await db.logs.clear()
    await db.meta.clear()
    setHabits([])
    setAllLogs([])
    setUsername('')
    setEditName('')
    setHasPin(false)
    setUnlocked(false)
    setSelectedHabitId(null)
    setSettingsAuthorized(false)
    setTab('today')
  }

  if (hasPin === null) return null

  // Lock Screen
  if (!unlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-zinc-950">
        <form
          onSubmit={handlePinSubmit}
          className="w-full max-w-xs bg-zinc-900 border border-zinc-800 rounded-3xl p-7 text-center shadow-2xl"
        >
          <div className="w-12 h-12 mx-auto mb-4 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">
            {hasPin && username ? `Welcome back, ${username}` : 'HabitFlow'}
          </h1>
          <p className="text-xs text-zinc-400 mt-1 mb-5">
            {hasPin ? 'Enter your 4-digit PIN to unlock' : 'Create a local profile (offline only)'}
          </p>

          {(!hasPin || !username) && (
            <input
              type="text"
              value={nameInput}
              onChange={e => setNameInput(e.target.value)}
              placeholder="Your name (e.g., Harman)"
              maxLength={24}
              className="w-full text-center text-sm py-3 px-4 mb-3 rounded-xl bg-zinc-950 border border-zinc-800 focus:outline-none focus:border-emerald-500"
            />
          )}

          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinInput}
            onChange={e => setPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder="••••"
            className="w-full text-center text-2xl tracking-[0.6em] py-3 rounded-xl bg-zinc-950 border border-zinc-800 focus:outline-none focus:border-emerald-500"
          />
          {pinError && <p className="text-xs text-rose-400 mt-3">{pinError}</p>}
          <button
            type="submit"
            className="w-full mt-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold transition"
          >
            {hasPin ? 'Unlock' : 'Create Local Profile'}
          </button>
          <p className="text-[11px] text-zinc-500 mt-4">Zero servers • No cloud backup</p>
        </form>
      </div>
    )
  }

  // HABIT DETAILS FULL MONTH CALENDAR VIEW
  const selectedHabit = habits.find(h => h.id === selectedHabitId)
  if (selectedHabit) {
    const grid = getMonthGrid(viewYear, viewMonth)
    const monthPct = getMonthPercentage(selectedHabit.id, viewYear, viewMonth)
    const streak = getStreak(selectedHabit.id)

    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-10">
        <div className="max-w-md mx-auto px-4 pt-5">
          {/* Top Bar */}
          <div className="flex items-center justify-between mb-6">
            <button
              onClick={() => setSelectedHabitId(null)}
              className="flex items-center gap-2 text-zinc-300 hover:text-white transition"
            >
              <ArrowLeft className="w-5 h-5" />
              <span className="text-lg font-semibold">Habit details</span>
            </button>
            <button
              onClick={() => deleteHabit(selectedHabit.id)}
              className="p-2 text-zinc-500 hover:text-rose-400 transition"
              aria-label="Delete habit"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Habit Title & Stats */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold">{selectedHabit.name}</h2>
              <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-1">
                <Flame className="w-3.5 h-3.5 text-amber-400" /> {streak} day streak
              </p>
            </div>
            <span className="text-sm font-semibold text-zinc-300">{monthPct}%</span>
          </div>

          {/* Month Switcher */}
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-3xl p-4">
            <div className="flex items-center justify-between mb-5 px-2">
              <button
                onClick={() => changeMonth(-1)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-sm font-semibold">{getMonthLabel(viewYear, viewMonth)}</span>
              <button
                onClick={() => changeMonth(1)}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Weekday Labels */}
            <div className="grid grid-cols-7 gap-2 mb-3 text-center">
              {WEEKDAYS.map(w => (
                <span key={w} className="text-[11px] text-zinc-500 font-medium">
                  {w}
                </span>
              ))}
            </div>

            {/* Month Days Grid */}
            <div className="grid grid-cols-7 gap-y-3 gap-x-2 justify-items-center">
              {grid.map(cell => {
                if (!cell.inMonth) {
                  return (
                    <div
                      key={cell.date}
                      className="w-9 h-9 rounded-full flex items-center justify-center text-xs text-zinc-800"
                    >
                      {cell.dayNum}
                    </div>
                  )
                }

                const status = getStatus(selectedHabit.id, cell.date)
                const isToday = cell.date === today

                let circleClass = 'border border-zinc-700 text-zinc-400'
                let content = cell.dayNum

                if (status === 'done') {
                  circleClass = 'bg-emerald-400 text-zinc-950 border-transparent'
                  content = <Check className="w-4 h-4 stroke-[3]" />
                } else if (status === 'skipped') {
                  circleClass = 'bg-zinc-400 text-zinc-950 border-transparent'
                  content = <Minus className="w-4 h-4 stroke-[3]" />
                } else if (status === 'missed') {
                  circleClass = 'bg-rose-500 text-zinc-950 border-transparent'
                  content = <X className="w-4 h-4 stroke-[3]" />
                }

                return (
                  <button
                    key={cell.date}
                    onClick={() => cycleDateStatus(selectedHabit.id, cell.date)}
                    className="flex flex-col items-center gap-1"
                    title={cell.date}
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold transition active:scale-90 ${circleClass}`}
                    >
                      {content}
                    </div>
                    {isToday && <span className="w-3 h-0.5 rounded-full bg-sky-400" />}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Legend / Helper */}
          <div className="flex items-center justify-center gap-4 mt-5 text-[11px] text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block" /> Done
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-zinc-400 inline-block" /> Skip
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" /> Miss
            </span>
          </div>
          <p className="text-center text-[11px] text-zinc-500 mt-2">
            Tap any date to cycle: Done → Skip → Miss → Clear
          </p>
        </div>
      </div>
    )
  }

  const completedCount = habits.filter(h => getStatus(h.id, today) === 'done').length
  const progress = habits.length ? Math.round((completedCount / habits.length) * 100) : 0
  const chartData = weekDays.map(day => ({
    ...day,
    count: habits.filter(h => getStatus(h.id, day.date) === 'done').length
  }))

  const headerTitle =
    tab === 'today' ? 'Today' : tab === 'stats' ? 'Stats & History' : 'Settings'

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-24">
      <div className="max-w-md mx-auto px-4 pt-6">
        {/* Header */}
        <header className="flex items-center justify-between mb-6">
          <div>
            <p className="text-xs text-emerald-400 font-medium">
              {username ? username : 'Local Profile'}
            </p>
            <h1 className="text-2xl font-bold tracking-tight">{headerTitle}</h1>
            {tab !== 'settings' && <p className="text-xs text-zinc-400">{today}</p>}
          </div>
          {tab !== 'settings' && (
            <div className="px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-medium text-emerald-400">
              {completedCount}/{habits.length} done ({progress}%)
            </div>
          )}
        </header>

        {/* TODAY TAB */}
        {tab === 'today' && (
          <>
            <div className="h-2 w-full bg-zinc-900 rounded-full overflow-hidden mb-6">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>

            <form onSubmit={addHabit} className="flex gap-2 mb-5">
              <input
                type="text"
                value={newHabit}
                onChange={e => setNewHabit(e.target.value)}
                placeholder="New habit (e.g., Wake up 4)"
                className="flex-1 px-4 py-3 rounded-2xl bg-zinc-900 border border-zinc-800 text-sm focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-4 rounded-2xl bg-emerald-500 text-zinc-950 font-semibold flex items-center justify-center active:scale-95 transition"
              >
                <Plus className="w-5 h-5" />
              </button>
            </form>

            <div className="space-y-3">
              {habits.length === 0 && (
                <p className="text-center text-sm text-zinc-500 py-10">
                  No habits yet. Add your first one above.
                </p>
              )}
              {habits.map((habit, index) => {
                const status = getStatus(habit.id, today)
                const done = status === 'done'
                const skipped = status === 'skipped'
                const streak = getStreak(habit.id)

                return (
                  <div
                    key={habit.id}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border transition ${
                      done
                        ? 'bg-zinc-900/90 border-emerald-500/40'
                        : skipped
                        ? 'bg-zinc-900/70 border-zinc-600'
                        : 'bg-zinc-900/50 border-zinc-800'
                    }`}
                  >
                    {/* Check circle */}
                    <button
                      onClick={() => toggleDoneToday(habit.id)}
                      className={`w-7 h-7 rounded-full flex items-center justify-center border transition shrink-0 mr-3 ${
                        done
                          ? 'border-transparent bg-emerald-400 text-zinc-950'
                          : skipped
                          ? 'border-transparent bg-zinc-400 text-zinc-950'
                          : 'border-zinc-700'
                      }`}
                      aria-label="Mark done"
                    >
                      {done && <Check className="w-4 h-4 stroke-[3]" />}
                      {skipped && <Minus className="w-4 h-4 stroke-[3]" />}
                    </button>

                    {/* Clickable title -> opens full month Habit details */}
                    <button
                      onClick={() => openHabitDetails(habit.id)}
                      className="flex-1 text-left"
                    >
                      <p
                        className={`text-sm font-medium ${
                          done ? 'line-through text-zinc-400' : skipped ? 'text-zinc-400' : ''
                        }`}
                      >
                        {habit.name}
                      </p>
                      {showStreaks && (
                        <p className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                          <Flame className="w-3 h-3 text-amber-400" /> {streak} day streak
                          {skipped && <span className="text-zinc-400 ml-1">• Skipped</span>}
                        </p>
                      )}
                    </button>

                    {/* Skip / Move / Delete */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => toggleSkipToday(habit.id)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium border transition mr-1 ${
                          skipped
                            ? 'bg-zinc-300 text-zinc-950 border-transparent'
                            : 'text-zinc-400 border-zinc-800 hover:border-zinc-600'
                        }`}
                        title="Skip today"
                      >
                        Skip
                      </button>
                      <button
                        onClick={() => moveHabit(index, -1)}
                        disabled={index === 0}
                        className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-20 transition"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => moveHabit(index, 1)}
                        disabled={index === habits.length - 1}
                        className="p-1 text-zinc-500 hover:text-zinc-200 disabled:opacity-20 transition"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
            {habits.length > 0 && (
              <p className="text-center text-[11px] text-zinc-500 mt-5">
                Tap any habit name to open its full month calendar
              </p>
            )}
          </>
        )}

        {/* STATS TAB */}
        {tab === 'stats' && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold">Last 7 Days</h2>
                <span className="text-[11px] text-zinc-400">Max {habits.length}/day</span>
              </div>
              <div className="flex items-end justify-between gap-2 h-28">
                {chartData.map(day => {
                  const pct = habits.length ? Math.round((day.count / habits.length) * 100) : 0
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <span className="text-[10px] text-zinc-400">{day.count}</span>
                      <div className="w-full max-w-[26px] h-16 bg-zinc-950 rounded-lg overflow-hidden flex items-end">
                        <div
                          className="w-full bg-emerald-500 rounded-lg transition-all duration-300"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-zinc-500">{day.dayLabel}</span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Month Selector for All Habits */}
            <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-zinc-900 border border-zinc-800">
              <button
                onClick={() => changeMonth(-1)}
                className="p-1.5 text-zinc-400 hover:text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold">{getMonthLabel(viewYear, viewMonth)}</span>
              <button
                onClick={() => changeMonth(1)}
                className="p-1.5 text-zinc-400 hover:text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {habits.map(habit => {
                const monthPct = getMonthPercentage(habit.id, viewYear, viewMonth)
                const streak = getStreak(habit.id)
                return (
                  <button
                    key={habit.id}
                    onClick={() => setSelectedHabitId(habit.id)}
                    className="w-full p-4 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between hover:border-zinc-600 transition text-left"
                  >
                    <div>
                      <p className="text-sm font-medium">{habit.name}</p>
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1 mt-1">
                        <Flame className="w-3 h-3 text-amber-400" /> {streak} day streak • Tap to view calendar
                      </p>
                    </div>
                    <span className="text-sm font-bold text-emerald-400">{monthPct}%</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && (
          <div className="space-y-5">
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <h2 className="text-sm font-semibold">Profile & Security</h2>
              </div>

              {settingsMsg.text && (
                <p
                  className={`text-xs mb-3 px-3 py-2 rounded-xl border ${
                    settingsMsg.type === 'error'
                      ? 'text-rose-300 bg-rose-500/10 border-rose-500/20'
                      : 'text-emerald-300 bg-emerald-500/10 border-emerald-500/20'
                  }`}
                >
                  {settingsMsg.text}
                </p>
              )}

              {!settingsAuthorized ? (
                <form onSubmit={authorizeSettings} className="space-y-3">
                  <p className="text-xs text-zinc-400">
                    Enter your current 4-digit PIN to change your name, change your PIN, or reset data.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={settingsAuthPin}
                      onChange={e => setSettingsAuthPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Current PIN"
                      className="flex-1 px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm tracking-[0.2em] focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold"
                    >
                      Verify
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-5">
                  <form onSubmit={saveProfileName} className="space-y-2">
                    <label className="text-xs text-zinc-400">Display Name</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        maxLength={24}
                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 text-xs font-semibold"
                      >
                        Save
                      </button>
                    </div>
                  </form>

                  <form onSubmit={saveNewPin} className="space-y-2 pt-3 border-t border-zinc-800">
                    <label className="text-xs text-zinc-400">Change 4-Digit PIN</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={newPin}
                        onChange={e => setNewPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="New PIN"
                        className="px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm tracking-[0.2em] focus:outline-none focus:border-emerald-500"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={confirmNewPin}
                        onChange={e => setConfirmNewPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="Confirm PIN"
                        className="px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm tracking-[0.2em] focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold transition"
                    >
                      Update PIN
                    </button>
                  </form>

                  <div className="pt-3 border-t border-zinc-800">
                    <button
                      onClick={resetAllData}
                      className="w-full py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reset All Local Data
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <h2 className="text-sm font-semibold">App Preferences</h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm">Require PIN on startup</p>
                  <p className="text-[11px] text-zinc-500">Ask for PIN every time you open the app</p>
                </div>
                <button
                  onClick={() =>
                    toggleSetting('requirePinOnLoad', !requirePinOnLoad, setRequirePinOnLoad)
                  }
                  className={`w-11 h-6 rounded-full p-0.5 transition ${
                    requirePinOnLoad ? 'bg-emerald-500' : 'bg-zinc-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      requirePinOnLoad ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm">Show streaks on Today</p>
                  <p className="text-[11px] text-zinc-500">Display the flame count under each habit</p>
                </div>
                <button
                  onClick={() => toggleSetting('showStreaks', !showStreaks, setShowStreaks)}
                  className={`w-11 h-6 rounded-full p-0.5 transition ${
                    showStreaks ? 'bg-emerald-500' : 'bg-zinc-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      showStreaks ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 bg-zinc-950/90 backdrop-blur-lg border-t border-zinc-800">
        <div className="max-w-md mx-auto flex justify-around py-3">
          <button
            onClick={() => setTab('today')}
            className={`flex flex-col items-center gap-1 text-xs ${
              tab === 'today' ? 'text-emerald-400' : 'text-zinc-500'
            }`}
          >
            <CalendarCheck className="w-5 h-5" />
            Today
          </button>
          <button
            onClick={() => setTab('stats')}
            className={`flex flex-col items-center gap-1 text-xs ${
              tab === 'stats' ? 'text-emerald-400' : 'text-zinc-500'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            Stats
          </button>
          <button
            onClick={() => setTab('settings')}
            className={`flex flex-col items-center gap-1 text-xs ${
              tab === 'settings' ? 'text-emerald-400' : 'text-zinc-500'
            }`}
          >
            <Settings className="w-5 h-5" />
            Settings
          </button>
          <button
            onClick={() => setUnlocked(false)}
            className="flex flex-col items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300"
          >
            <Lock className="w-5 h-5" />
            Lock
          </button>
        </div>
      </nav>
    </div>
  )
}

