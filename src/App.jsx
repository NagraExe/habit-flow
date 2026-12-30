import { useEffect, useState } from 'react'
import { db, hashPin, getTodayStr, getPastDays, formatDate } from './db'
import {
  Check,
  Plus,
  Trash2,
  Lock,
  BarChart3,
  CalendarCheck,
  Flame,
  ArrowUp,
  ArrowDown,
  Settings,
  ShieldCheck,
  RotateCcw
} from 'lucide-react'

const COLORS = ['#10b981', '#6366f1', '#f59e0b', '#ec4899', '#06b6d4']

export default function App() {
  const [hasPin, setHasPin] = useState(null)
  const [unlocked, setUnlocked] = useState(false)
  const [username, setUsername] = useState('')
  const [nameInput, setNameInput] = useState('')
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  // Preferences (stored locally in db.meta)
  const [requirePinOnLoad, setRequirePinOnLoad] = useState(true)
  const [showStreaks, setShowStreaks] = useState(true)
  const [defaultStatsRange, setDefaultStatsRange] = useState('week')

  const [tab, setTab] = useState('today')
  const [statsRange, setStatsRange] = useState('week')
  const [habits, setHabits] = useState([])
  const [todayLogs, setTodayLogs] = useState(new Set())
  const [allLogs, setAllLogs] = useState([])
  const [newHabit, setNewHabit] = useState('')

  // Settings tab states
  const [settingsAuthPin, setSettingsAuthPin] = useState('')
  const [settingsAuthorized, setSettingsAuthorized] = useState(false)
  const [settingsMsg, setSettingsMsg] = useState({ type: '', text: '' })
  const [editName, setEditName] = useState('')
  const [newPin, setNewPin] = useState('')
  const [confirmNewPin, setConfirmNewPin] = useState('')

  const today = getTodayStr()
  const weekDays = getPastDays(7)
  const monthDays = getPastDays(30)

  useEffect(() => {
    async function init() {
      const savedPin = await db.meta.get('pinHash')
      const savedName = await db.meta.get('username')
      const savedReqPin = await db.meta.get('requirePinOnLoad')
      const savedShowStreaks = await db.meta.get('showStreaks')
      const savedDefaultStats = await db.meta.get('defaultStatsRange')

      const pinExists = !!savedPin
      setHasPin(pinExists)
      if (savedName?.value) {
        setUsername(savedName.value)
        setEditName(savedName.value)
      }

      const reqPin = savedReqPin ? savedReqPin.value : true
      setRequirePinOnLoad(reqPin)
      if (savedShowStreaks !== undefined) setShowStreaks(savedShowStreaks.value)
      if (savedDefaultStats?.value) {
        setDefaultStatsRange(savedDefaultStats.value)
        setStatsRange(savedDefaultStats.value)
      }

      if (pinExists && !reqPin) {
        setUnlocked(true)
      }

      if (navigator.storage?.persist) {
        navigator.storage.persist()
      }
    }
    init()
  }, [])

  useEffect(() => {
    if (unlocked) loadData()
  }, [unlocked])

  // Lock settings authorization whenever you leave the settings tab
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
    setTodayLogs(new Set(logs.filter(l => l.date === today).map(l => l.habitId)))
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
    const currentOrder = current.order ?? index
    const targetOrder = target.order ?? targetIndex

    await db.habits.update(current.id, { order: targetOrder })
    await db.habits.update(target.id, { order: currentOrder })
    loadData()
  }

  async function toggleHabit(habitId, dateStr = today) {
    const existing = await db.logs.where({ habitId, date: dateStr }).first()
    if (existing) {
      await db.logs.delete(existing.id)
    } else {
      await db.logs.add({ habitId, date: dateStr })
    }
    loadData()
  }

  async function deleteHabit(id) {
    await db.habits.delete(id)
    await db.logs.where('habitId').equals(id).delete()
    loadData()
  }

  function getStreak(habitId) {
    const dates = new Set(allLogs.filter(l => l.habitId === habitId).map(l => l.date))
    let streak = 0
    const d = new Date()
    while (true) {
      const str = formatDate(d)
      if (dates.has(str)) {
        streak++
        d.setDate(d.getDate() - 1)
      } else {
        if (str === today) {
          d.setDate(d.getDate() - 1)
          continue
        }
        break
      }
    }
    return streak
  }

  function isDoneOn(habitId, dateStr) {
    return allLogs.some(l => l.habitId === habitId && l.date === dateStr)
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
    setTodayLogs(new Set())
    setUsername('')
    setEditName('')
    setHasPin(false)
    setUnlocked(false)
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

  const completedCount = habits.filter(h => todayLogs.has(h.id)).length
  const progress = habits.length ? Math.round((completedCount / habits.length) * 100) : 0
  const chartData = weekDays.map(day => ({
    ...day,
    count: habits.filter(h => isDoneOn(h.id, day.date)).length
  }))

  const headerTitle =
    tab === 'today' ? 'Today' : tab === 'stats' ? 'Stats & Progress' : 'Settings'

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
                placeholder="New habit (e.g., Study DSA, Drink water)"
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
                const done = todayLogs.has(habit.id)
                const streak = getStreak(habit.id)
                return (
                  <div
                    key={habit.id}
                    className={`flex items-center justify-between p-3.5 rounded-2xl border transition ${
                      done ? 'bg-zinc-900/90 border-emerald-500/40' : 'bg-zinc-900/50 border-zinc-800'
                    }`}
                  >
                    <button
                      onClick={() => toggleHabit(habit.id)}
                      className="flex items-center gap-3 flex-1 text-left"
                    >
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center border transition shrink-0 ${
                          done ? 'border-transparent text-zinc-950' : 'border-zinc-700'
                        }`}
                        style={{ backgroundColor: done ? habit.color : 'transparent' }}
                      >
                        {done && <Check className="w-4 h-4 stroke-[3]" />}
                      </div>
                      <div>
                        <p className={`text-sm font-medium ${done ? 'line-through text-zinc-400' : ''}`}>
                          {habit.name}
                        </p>
                        {showStreaks && (
                          <p className="text-[11px] text-zinc-500 flex items-center gap-1 mt-0.5">
                            <Flame className="w-3 h-3 text-amber-400" /> {streak} day streak
                          </p>
                        )}
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => moveHabit(index, -1)}
                        disabled={index === 0}
                        className="p-1.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-20 transition"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => moveHabit(index, 1)}
                        disabled={index === habits.length - 1}
                        className="p-1.5 text-zinc-500 hover:text-zinc-200 disabled:opacity-20 transition"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteHabit(habit.id)}
                        className="p-1.5 text-zinc-500 hover:text-rose-400 transition ml-1"
                        aria-label="Delete habit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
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

            <div className="flex gap-2 p-1 bg-zinc-900 border border-zinc-800 rounded-xl">
              <button
                onClick={() => setStatsRange('week')}
                className={`flex-1 py-2 rounded-lg text-xs font-medium transition ${
                  statsRange === 'week' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                Week View
              </button>
              <button
                onClick={() => setStatsRange('month')}
                className={`flex-1 py-2 rounded-lg text-xs font-medium transition ${
                  statsRange === 'month' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-400'
                }`}
              >
                Month View (30d)
              </button>
            </div>

            {habits.length === 0 && (
              <p className="text-center text-sm text-zinc-500 py-8">
                Add habits on the Today tab to see graphs and grids.
              </p>
            )}

            <div className="space-y-3">
              {habits.map(habit => {
                const days = statsRange === 'week' ? weekDays : monthDays
                const completedInRange = days.filter(d => isDoneOn(habit.id, d.date)).length
                const streak = getStreak(habit.id)

                return (
                  <div
                    key={habit.id}
                    className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: habit.color }}
                        />
                        <p className="text-sm font-medium">{habit.name}</p>
                      </div>
                      <span className="text-xs font-semibold text-amber-400 flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5" /> {streak}d
                      </span>
                    </div>

                    {statsRange === 'week' ? (
                      <div className="grid grid-cols-7 gap-2">
                        {weekDays.map(day => {
                          const done = isDoneOn(habit.id, day.date)
                          return (
                            <button
                              key={day.date}
                              onClick={() => toggleHabit(habit.id, day.date)}
                              className="flex flex-col items-center gap-1"
                              title={day.date}
                            >
                              <div
                                className={`w-8 h-8 rounded-xl border flex items-center justify-center transition ${
                                  done ? 'border-transparent text-zinc-950' : 'border-zinc-800 bg-zinc-950'
                                }`}
                                style={{ backgroundColor: done ? habit.color : undefined }}
                              >
                                {done && <Check className="w-4 h-4 stroke-[3]" />}
                              </div>
                              <span className="text-[10px] text-zinc-500">{day.dayLabel}</span>
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-10 gap-1.5">
                        {monthDays.map(day => {
                          const done = isDoneOn(habit.id, day.date)
                          return (
                            <button
                              key={day.date}
                              onClick={() => toggleHabit(habit.id, day.date)}
                              title={day.date}
                              className="aspect-square rounded-md border border-zinc-800/80 transition"
                              style={{
                                backgroundColor: done ? habit.color : '#09090b',
                                borderColor: done ? 'transparent' : undefined
                              }}
                            />
                          )
                        })}
                      </div>
                    )}

                    <p className="text-[11px] text-zinc-500 mt-3">
                      {completedInRange}/{days.length} completed in last {days.length} days • Tap any box to toggle
                    </p>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === 'settings' && (
          <div className="space-y-5">
            {/* Security Section (PIN Required to Edit Name / PIN) */}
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
                  {/* Change Name */}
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

                  {/* Change PIN */}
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

                  {/* Danger Zone: Reset */}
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

            {/* General App Preferences */}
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

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm">Default Stats view</p>
                  <p className="text-[11px] text-zinc-500">Grid shown when opening Stats</p>
                </div>
                <select
                  value={defaultStatsRange}
                  onChange={e => {
                    const val = e.target.value
                    setDefaultStatsRange(val)
                    setStatsRange(val)
                    db.meta.put({ key: 'defaultStatsRange', value: val })
                  }}
                  className="bg-zinc-950 border border-zinc-800 text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500"
                >
                  <option value="week">Week (7d)</option>
                  <option value="month">Month (30d)</option>
                </select>
              </div>
            </div>

            <p className="text-center text-[11px] text-zinc-500">
              HabitFlow • Stored locally on this device • Zero servers
            </p>
          </div>
        )}
      </div>

      {/* Mobile-First Bottom Navigation */}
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
