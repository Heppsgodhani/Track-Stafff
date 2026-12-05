import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useAuth } from '../client/src/context/AuthContext';
import { apiRequest } from '../client/src/services/api';
import '../client/src/styles/dashboard-fancy.css';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const GOAL_OPTIONS = [6, 8, 9];

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const fmt = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))} : ${pad(Math.floor((s % 3600) / 60))} : ${pad(s % 60)}`;
};

const fmtHMS = (ms) => fmt(ms).replace(/ /g, '');

const fmtHuman = (ms) => {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${pad(m)}m`;
};

const fmtWallClock = (d) =>
  d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

const fmtFullDate = (d) =>
  d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

function RadialGauge({ percent, strokeColor, icon, label }) {
  const r = 34;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="df-ring-wrap" aria-label={label}>
      <svg className="df-ring-svg" viewBox="0 0 82 82">
        <defs>
          <linearGradient id={`grad-${label}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={strokeColor[0]} />
            <stop offset="100%" stopColor={strokeColor[1]} />
          </linearGradient>
        </defs>
        <circle className="df-ring-track" cx="41" cy="41" r={r} />
        <circle
          className="df-ring-fill"
          cx="41"
          cy="41"
          r={r}
          stroke={`url(#grad-${label})`}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="df-ring-center">
        <span className="df-ring-icon">{icon}</span>
        <span className="df-ring-pct">{Math.round(clamped)}%</span>
      </div>
    </div>
  );
}

const getUserStorageKeys = (email) => ({
  stateKey: `timeState:${email}`,
  historyKey: `timeHistory2:${email}`
});

const readSavedTimerState = (stateKey) => {
  try {
    const saved = JSON.parse(localStorage.getItem(stateKey));
    if (saved && saved.date) return saved;
  } catch (e) {}
  return {
    date: dayKey(new Date()),
    mode: 'idle',
    activeMs: 0,
    breakMs: 0,
    lastTs: Date.now()
  };
};

const readSavedHistory = (historyKey) => {
  try {
    return JSON.parse(localStorage.getItem(historyKey)) || {};
  } catch (e) {
    return {};
  }
};

export default function DashboardTab() {
  const { user } = useAuth();
  const userEmail = (user?.email || 'default@trackstaff.com').trim().toLowerCase();
  const storageKeys = useMemo(() => getUserStorageKeys(userEmail), [userEmail]);
  const storageKeysRef = useRef(storageKeys);
  storageKeysRef.current = storageKeys;

  const [timerState, setTimerState] = useState(() =>
    readSavedTimerState(getUserStorageKeys(userEmail).stateKey)
  );

  const [history, setHistory] = useState(() =>
    readSavedHistory(getUserStorageKeys(userEmail).historyKey)
  );

  const [goalHours, setGoalHours] = useState(() => {
    try {
      const savedGoal = Number(localStorage.getItem('dailyGoalHours'));
      if (GOAL_OPTIONS.includes(savedGoal)) return savedGoal;
    } catch (e) {}
    return 8;
  });

  const [nowDate, setNowDate] = useState(() => new Date());
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [selectedKey, setSelectedKey] = useState(() => dayKey(new Date()));

  const stateRef = useRef(timerState);
  stateRef.current = timerState;

  const historyRef = useRef(history);
  historyRef.current = history;

  const companyEmail = (user?.companyEmail || '').trim().toLowerCase();

  const syncTodayToServer = useCallback(async (st) => {
    try {
      await apiRequest('/attendance/today', {
        method: 'PUT',
        body: JSON.stringify({
          userEmail,
          companyEmail,
          date: st.date,
          mode: st.mode,
          activeMs: st.activeMs,
          breakMs: st.breakMs,
          lastTs: st.lastTs
        })
      });
    } catch (e) {
      // Offline / local fallback already saved in localStorage
    }
  }, [userEmail, companyEmail]);

  // Reset local state & load history from MongoDB when userEmail changes
  useEffect(() => {
    let active = true;
    const { stateKey, historyKey } = getUserStorageKeys(userEmail);
    const localState = readSavedTimerState(stateKey);
    const localHist = readSavedHistory(historyKey);

    stateRef.current = localState;
    historyRef.current = localHist;
    setTimerState(localState);
    setHistory(localHist);

    async function loadFromDb() {
      try {
        const records = await apiRequest(`/attendance?userEmail=${encodeURIComponent(userEmail)}`);
        if (!active || !Array.isArray(records)) return;
        const nextHistory = { ...historyRef.current };
        const today = dayKey(new Date());
        records.forEach((rec) => {
          nextHistory[rec.date] = { a: rec.activeMs || 0, b: rec.breakMs || 0 };
          if (rec.date === today && (rec.activeMs >= (stateRef.current.activeMs || 0) || rec.mode !== 'idle')) {
            const restored = {
              date: rec.date,
              mode: rec.mode || 'idle',
              activeMs: rec.activeMs || 0,
              breakMs: rec.breakMs || 0,
              lastTs: rec.lastTs || Date.now()
            };
            stateRef.current = restored;
            setTimerState(restored);
            try {
              localStorage.setItem(stateKey, JSON.stringify(restored));
            } catch (e) {}
          }
        });
        historyRef.current = nextHistory;
        setHistory(nextHistory);
        localStorage.setItem(historyKey, JSON.stringify(nextHistory));
      } catch (err) {
        // Use localStorage data
      }
    }
    loadFromDb();
    return () => {
      active = false;
    };
  }, [userEmail]);

  const computeTick = useCallback((overrideMode = null) => {
    const now = Date.now();
    const dNow = new Date(now);
    const today = dayKey(dNow);
    let cur = { ...stateRef.current };
    const nextHist = { ...historyRef.current };

    if (cur.date !== today) {
      const midnight = new Date(dNow);
      midnight.setHours(0, 0, 0, 0);
      const cut = midnight.getTime();
      const part = Math.max(0, Math.min(now, cut) - cur.lastTs);
      if (cur.mode === 'working') cur.activeMs += part;
      if (cur.mode === 'break') cur.breakMs += part;
      nextHist[cur.date] = { a: cur.activeMs, b: cur.breakMs };
      cur = { date: today, mode: cur.mode, activeMs: 0, breakMs: 0, lastTs: cut };
    }

    const diff = Math.max(0, now - cur.lastTs);
    if (cur.mode === 'working') cur.activeMs += diff;
    if (cur.mode === 'break') cur.breakMs += diff;
    cur.lastTs = now;
    if (overrideMode !== null) {
      cur.mode = overrideMode;
    }

    nextHist[cur.date] = { a: cur.activeMs, b: cur.breakMs };
    stateRef.current = cur;
    historyRef.current = nextHist;

    setNowDate(dNow);
    setTimerState(cur);
    setHistory(nextHist);

    try {
      localStorage.setItem(storageKeysRef.current.stateKey, JSON.stringify(cur));
      localStorage.setItem(storageKeysRef.current.historyKey, JSON.stringify(nextHist));
    } catch (e) {}

    return cur;
  }, []);

  useEffect(() => {
    computeTick();
    const timer = setInterval(() => {
      computeTick();
    }, 1000);

    const dbSyncTimer = setInterval(() => {
      if (stateRef.current.mode !== 'idle') {
        syncTodayToServer(stateRef.current);
      }
    }, 15000);

    return () => {
      clearInterval(timer);
      clearInterval(dbSyncTimer);
    };
  }, [computeTick, syncTodayToServer]);

  const handleWorkToggle = () => {
    const nextMode = stateRef.current.mode === 'idle' ? 'working' : 'idle';
    const updated = computeTick(nextMode);
    syncTodayToServer(updated);
  };

  const handleBreakToggle = () => {
    let nextMode = stateRef.current.mode;
    if (stateRef.current.mode === 'working') nextMode = 'break';
    else if (stateRef.current.mode === 'break') nextMode = 'working';
    const updated = computeTick(nextMode);
    syncTodayToServer(updated);
  };

  const handleGoalChange = (hrs) => {
    setGoalHours(hrs);
    try {
      localStorage.setItem('dailyGoalHours', String(hrs));
    } catch (e) {}
  };

  const handlePrevMonth = () => {
    setViewMonth((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setViewMonth((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  const handleJumpToday = () => {
    const d = new Date();
    setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
    setSelectedKey(dayKey(d));
  };

  // Greeting & Today metrics
  const hour = nowDate.getHours();
  const wish = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const displayName = user?.fullName || '';
  const todayKey = dayKey(nowDate);
  const working = timerState.mode !== 'idle';

  const goalMs = goalHours * 3600000;
  const activePercent = Math.min(100, (timerState.activeMs / goalMs) * 100);
  const remainingMs = Math.max(0, goalMs - timerState.activeMs);

  const breakRefMs = 60 * 60000; // 1h reference gauge
  const breakPercent = Math.min(100, (timerState.breakMs / breakRefMs) * 100);

  const totalTodayMs = timerState.activeMs + timerState.breakMs;
  const focusEfficiency = totalTodayMs > 0 ? Math.round((timerState.activeMs / totalTodayMs) * 100) : 100;

  // Monthly statistics & calendar cells for viewMonth
  const { year: y, month: m } = viewMonth;

  const { calendarCells, monthActiveMs, monthActiveDays } = useMemo(() => {
    const first = new Date(y, m, 1).getDay();
    const dim = new Date(y, m + 1, 0).getDate();
    const prevDays = new Date(y, m, 0).getDate();
    const total = Math.ceil((first + dim) / 7) * 7;

    const cells = [];
    let totalMs = 0;
    let activeDaysCount = 0;

    for (let i = 0; i < total; i++) {
      let dayNum;
      let other = false;
      let dateStr = '';
      let entry = null;

      if (i < first) {
        dayNum = prevDays - first + i + 1;
        other = true;
      } else if (i >= first + dim) {
        dayNum = i - first - dim + 1;
        other = true;
      } else {
        dayNum = i - first + 1;
        dateStr = `${y}-${pad(m + 1)}-${pad(dayNum)}`;
        entry = history[dateStr] || null;
        if (entry && entry.a > 0) {
          totalMs += entry.a;
          activeDaysCount += 1;
        }
      }

      cells.push({
        key: i,
        dayNum,
        other,
        dateStr,
        isToday: !other && dateStr === todayKey,
        entry
      });
    }

    return {
      calendarCells: cells,
      monthActiveMs: totalMs,
      monthActiveDays: activeDaysCount
    };
  }, [y, m, history, todayKey]);

  // Streak & rolling 7-day sparkline
  const { streakDays, weekSpark } = useMemo(() => {
    let streak = 0;
    const cursor = new Date(nowDate);
    cursor.setHours(0, 0, 0, 0);

    // If today has no activity yet, allow streak check starting from yesterday
    const todayEntry = history[dayKey(cursor)];
    if (!todayEntry || todayEntry.a <= 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (true) {
      const k = dayKey(cursor);
      const ent = history[k];
      if (ent && ent.a > 0) {
        streak += 1;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    const spark = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(nowDate);
      d.setDate(d.getDate() - offset);
      const k = dayKey(d);
      const ent = history[k] || { a: 0, b: 0 };
      spark.push({
        key: k,
        label: WEEKDAYS[d.getDay()].slice(0, 2),
        activeMs: ent.a || 0,
        breakMs: ent.b || 0,
        isToday: offset === 0,
        fullLabel: `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`
      });
    }
    return { streakDays: streak, weekSpark: spark };
  }, [history, nowDate]);

  const maxSparkMs = Math.max(goalMs, ...weekSpark.map((s) => s.activeMs));
  const avgDailyMs = monthActiveDays > 0 ? Math.round(monthActiveMs / monthActiveDays) : 0;

  // Selected day spotlight details
  const selectedEntry = history[selectedKey] || { a: 0, b: 0 };
  const selectedDateObj = useMemo(() => {
    const [sy, sm, sd] = selectedKey.split('-').map(Number);
    if (!sy || !sm || !sd) return new Date();
    return new Date(sy, sm - 1, sd);
  }, [selectedKey]);
  const selectedTotal = (selectedEntry.a || 0) + (selectedEntry.b || 0);
  const selectedFocusRatio =
    selectedTotal > 0 ? Math.round(((selectedEntry.a || 0) / selectedTotal) * 100) : 0;

  const getHeatClass = (entry) => {
    if (!entry || !entry.a || entry.a <= 0) return '';
    if (entry.a >= goalMs) return 'heat-3';
    if (entry.a >= goalMs * 0.5) return 'heat-2';
    return 'heat-1';
  };

  return (
    <div className="tab-content dash-fancy">
      {/* 1. AMBIENT COMMAND HERO */}
      <section className="df-hero">
        <div className="df-hero-orb df-hero-orb-1" />
        <div className="df-hero-orb df-hero-orb-2" />

        <div className="df-hero-top">
          <div className="df-greeting-wrap">
            <span className="df-date-eyebrow">
              <span>✦</span> {fmtFullDate(nowDate)}
            </span>
            <h1 className="df-greeting-title">
              {wish},{' '}
              <span className="df-greeting-name">
                {displayName || 'Team Member'}
              </span>
            </h1>
          </div>

          <div className="df-hero-meta">
            <div className="df-goal-switch" title="Daily shift target">
              <span className="df-goal-label">Shift Goal</span>
              {GOAL_OPTIONS.map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  className={`df-goal-btn ${goalHours === hrs ? 'active' : ''}`}
                  onClick={() => handleGoalChange(hrs)}
                >
                  {hrs}h
                </button>
              ))}
            </div>

            <div className="df-clock-pill">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>{fmtWallClock(nowDate)}</span>
            </div>

            <div
              className={`df-status-pill ${
                timerState.mode === 'working'
                  ? 'is-working'
                  : timerState.mode === 'break'
                  ? 'is-break'
                  : 'is-idle'
              }`}
            >
              <span className="df-status-dot" />
              {timerState.mode === 'working'
                ? 'Live Focus Session'
                : timerState.mode === 'break'
                ? 'Recharging on Break'
                : 'Ready to Clock In'}
            </div>
          </div>
        </div>

        <div className="df-hero-grid">
          {/* Active Focus Card */}
          <div
            className={`df-timer-card active-type ${
              timerState.mode === 'working' ? 'is-running-work' : ''
            }`}
          >
            <div className="df-timer-info">
              <div className="df-timer-kicker">
                <span>Today&apos;s Active Focus</span>
                {timerState.mode === 'working' && (
                  <span className="df-eq" style={{ color: '#10b981' }}>
                    <span />
                    <span />
                    <span />
                  </span>
                )}
              </div>
              <div className="df-timer-value">{fmt(timerState.activeMs)}</div>
              <div className="df-timer-sub">
                {remainingMs > 0
                  ? `${fmtHuman(remainingMs)} left to ${goalHours}h goal`
                  : `Daily ${goalHours}h goal achieved!`}
              </div>
            </div>

            <RadialGauge
              percent={activePercent}
              strokeColor={['#4f46e5', '#10b981']}
              icon="⚡"
              label="active-goal"
            />
          </div>

          {/* Break Timer Card */}
          <div
            className={`df-timer-card break-type ${
              timerState.mode === 'break' ? 'is-running-break' : ''
            }`}
          >
            <div className="df-timer-info">
              <div className="df-timer-kicker">
                <span>Today&apos;s Break Time</span>
                {timerState.mode === 'break' && (
                  <span className="df-eq" style={{ color: '#f59e0b' }}>
                    <span />
                    <span />
                    <span />
                  </span>
                )}
              </div>
              <div className="df-timer-value">{fmt(timerState.breakMs)}</div>
              <div className="df-timer-sub">
                {timerState.mode === 'break'
                  ? 'Break timer counting...'
                  : timerState.breakMs > 0
                  ? `${Math.round(timerState.breakMs / 60000)}m recharge logged`
                  : 'No break taken yet'}
              </div>
            </div>

            <RadialGauge
              percent={breakPercent}
              strokeColor={['#f59e0b', '#ef4444']}
              icon="☕"
              label="break-gauge"
            />
          </div>

          {/* Kinetic Control Console */}
          <div className="df-console-card">
            <div className="df-console-btns">
              <button
                type="button"
                className={`df-btn df-btn-work ${working ? 'is-on' : ''}`}
                onClick={handleWorkToggle}
              >
                {working ? (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <rect x="6" y="6" width="12" height="12" rx="2" />
                    </svg>
                    End Work
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    Start Work
                  </>
                )}
              </button>

              <button
                type="button"
                className={`df-btn df-btn-break ${timerState.mode === 'break' ? 'is-on' : ''}`}
                disabled={!working}
                onClick={handleBreakToggle}
              >
                {timerState.mode === 'break' ? (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    Break End
                  </>
                ) : (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
                      <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
                      <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
                    </svg>
                    Break Start
                  </>
                )}
              </button>
            </div>

            <div className="df-telemetry">
              <span>
                Efficiency: <strong>{focusEfficiency}%</strong>
              </span>
              <span>
                Session Total: <strong>{fmtHuman(totalTodayMs)}</strong>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. BENTO ANALYTICS STRIP */}
      <section className="df-bento-grid">
        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">{SHORT_MONTHS[m]} Total Focus</span>
            <span className="df-bento-icon purple">⏱️</span>
          </div>
          <div className="df-bento-stat">{fmtHuman(monthActiveMs)}</div>
          <div className="df-bento-sub">
            Across <strong>{monthActiveDays}</strong> active {monthActiveDays === 1 ? 'day' : 'days'}
          </div>
        </div>

        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">Daily Average</span>
            <span className="df-bento-icon emerald">📈</span>
          </div>
          <div className="df-bento-stat">{fmtHuman(avgDailyMs)}</div>
          <div className="df-bento-sub">
            Per logged shift in {SHORT_MONTHS[m]}
          </div>
        </div>

        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">Active Streak</span>
            <span className="df-bento-icon amber">🔥</span>
          </div>
          <div className="df-bento-stat">
            {streakDays} {streakDays === 1 ? 'Day' : 'Days'}
          </div>
          <div className="df-bento-sub">
            {streakDays > 0 ? 'Keep the momentum going!' : 'Clock in to start a streak'}
          </div>
        </div>

        <div className="df-bento-card">
          <div className="df-bento-head">
            <span className="df-bento-title">7-Day Focus Pulse</span>
            <span className="df-bento-icon sky">📊</span>
          </div>
          <div className="df-spark-bars">
            {weekSpark.map((item) => {
              const pct = item.activeMs > 0 ? Math.max(12, Math.round((item.activeMs / maxSparkMs) * 100)) : 6;
              return (
                <div
                  key={item.key}
                  className={`df-spark-col ${item.isToday ? 'is-today' : ''}`}
                  title={`${item.fullLabel}: Active ${fmtHuman(item.activeMs)}, Break ${fmtHuman(item.breakMs)}`}
                >
                  <div className="df-spark-track">
                    <div className="df-spark-fill" style={{ height: `${pct}%` }} />
                  </div>
                  <span className="df-spark-day">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE ATTENDANCE CALENDAR + DAY INSPECTOR */}
      <section className="df-cal-card">
        <div className="df-cal-header">
          <div className="df-cal-title-group">
            <h2 className="df-cal-title">
              {MONTHS[m]} {y}
            </h2>
            <span className="df-cal-badge">
              {monthActiveDays} {monthActiveDays === 1 ? 'day' : 'days'} logged
            </span>
          </div>

          <div className="df-cal-controls">
            <button type="button" className="df-nav-btn" onClick={handlePrevMonth}>
              ← Prev
            </button>
            <button type="button" className="df-nav-btn is-today-btn" onClick={handleJumpToday}>
              Today
            </button>
            <button type="button" className="df-nav-btn" onClick={handleNextMonth}>
              Next →
            </button>
          </div>
        </div>

        <div className="df-cal-legend">
          <span className="df-legend-item">
            <span className="df-legend-swatch" style={{ background: '#d1fae5', border: '1px solid #a7f3d0' }} />
            &lt; {goalHours / 2}h
          </span>
          <span className="df-legend-item">
            <span className="df-legend-swatch" style={{ background: '#a7f3d0', border: '1px solid #6ee7b7' }} />
            {goalHours / 2}h – {goalHours}h
          </span>
          <span className="df-legend-item">
            <span className="df-legend-swatch" style={{ background: '#ede9fe', border: '1px solid #8b5cf6' }} />
            {goalHours}h+ Goal Met ★
          </span>
          <span className="df-legend-item">
            <span className="df-legend-swatch" style={{ background: '#fef3c7', border: '1px solid #fcd34d' }} />
            Break Logged
          </span>
        </div>

        <div className="df-cal-weekdays">
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="df-cal-weekday">
              {wd}
            </div>
          ))}
        </div>

        <div className="df-cal-grid">
          {calendarCells.map((cell) => {
            const hasActive = cell.entry && cell.entry.a > 0;
            const hasBreak = cell.entry && cell.entry.b > 0;
            const cellTotal = (cell.entry?.a || 0) + (cell.entry?.b || 0);
            const workPct = cellTotal > 0 ? Math.round(((cell.entry?.a || 0) / cellTotal) * 100) : 0;
            const brkPct = cellTotal > 0 ? 100 - workPct : 0;
            const goalMet = hasActive && cell.entry.a >= goalMs;

            return (
              <button
                key={cell.key}
                type="button"
                disabled={cell.other}
                onClick={() => !cell.other && setSelectedKey(cell.dateStr)}
                className={[
                  'df-day-cell',
                  cell.other ? 'is-other' : getHeatClass(cell.entry),
                  cell.isToday ? 'is-today' : '',
                  !cell.other && selectedKey === cell.dateStr ? 'is-selected' : ''
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                <div className="df-day-top">
                  <span className="df-day-num">{cell.dayNum}</span>
                  {cell.isToday && <span className="df-today-chip">TODAY</span>}
                  {!cell.isToday && goalMet && <span className="df-goal-star" title="Goal met">★</span>}
                </div>

                {!cell.other && (hasActive || hasBreak) && (
                  <div>
                    <div className="df-day-tags">
                      {hasActive && (
                        <span className="df-day-pill work">Active {fmtHMS(cell.entry.a)}</span>
                      )}
                      {hasBreak && (
                        <span className="df-day-pill brk">Break {fmtHMS(cell.entry.b)}</span>
                      )}
                    </div>
                    <div className="df-day-bar">
                      <span className="df-day-bar-work" style={{ width: `${workPct}%` }} />
                      <span className="df-day-bar-brk" style={{ width: `${brkPct}%` }} />
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Selected Day Spotlight Inspector */}
        <div className="df-inspector">
          <div className="df-inspector-date">
            <span>Selected Day Spotlight</span>
            <strong>{fmtFullDate(selectedDateObj)}</strong>
          </div>

          <div className="df-inspector-metrics">
            <div className="df-insp-stat">
              <small>Active Focus</small>
              <b className="is-green">{fmt(selectedEntry.a || 0)}</b>
            </div>
            <div className="df-insp-stat">
              <small>Break Time</small>
              <b className="is-amber">{fmt(selectedEntry.b || 0)}</b>
            </div>
            <div className="df-insp-stat">
              <small>Total Elapsed</small>
              <b>{fmtHuman(selectedTotal)}</b>
            </div>
            <div className="df-insp-stat">
              <small>Focus Ratio</small>
              <b>{selectedTotal > 0 ? `${selectedFocusRatio}%` : '—'}</b>
            </div>

            <span
              className={`df-insp-badge ${
                (selectedEntry.a || 0) >= goalMs
                  ? 'goal-met'
                  : selectedTotal === 0
                  ? 'empty'
                  : ''
              }`}
            >
              {(selectedEntry.a || 0) >= goalMs
                ? '★ Daily Goal Met'
                : selectedTotal > 0
                ? 'Logged Shift'
                : 'No Activity Logged'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
