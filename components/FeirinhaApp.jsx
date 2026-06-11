'use client';

import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const CATS = {
  MERCEARIA:  { emoji: '🥫', color: '#f59e0b', label: 'Mercearia'  },
  MISTURA:    { emoji: '🥩', color: '#f43f5e', label: 'Mistura'    },
  HORTIFRUTI: { emoji: '🍅', color: '#22c55e', label: 'Hortifruti' },
  HIGIENE:    { emoji: '🧴', color: '#60a5fa', label: 'Higiene'    },
  LIMPEZA:    { emoji: '🧹', color: '#a78bfa', label: 'Limpeza'    },
};

const MONTHS_FULL = [
  'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
  'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
];

const AVATAR_COLORS = ['#7c3aed','#0891b2','#059669','#d97706','#dc2626','#9d174d','#0369a1','#b45309'];

const NOW       = new Date();
const CUR_MONTH = NOW.getMonth() + 1;
const CUR_YEAR  = NOW.getFullYear();

// ─── API HELPERS ──────────────────────────────────────────────────────────────
const api = {
  async getUsers()        { const r = await fetch('/api/users');        return r.json(); },
  async getTransactions() { const r = await fetch('/api/transactions'); return r.json(); },

  async saveUser(user) {
    await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
  },

  async deleteUser(id) {
    await fetch('/api/users', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  },

  async addTransactions(entries) {
    await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entries),
    });
  },

  async deleteTransaction(id) {
    await fetch('/api/transactions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
  },

  async analyze(imageBase64, mimeType) {
    const r = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, mimeType }),
    });
    const data = await r.json();
    if (data.error) throw new Error(data.error);
    return data;
  },
};

// ─── UTILS ────────────────────────────────────────────────────────────────────
const fmt = v => `R$\u00a0${(+v || 0).toFixed(2).replace('.', ',')}`;

function monthSummary(txs, month, year) {
  const base = { MERCEARIA: 0, MISTURA: 0, HORTIFRUTI: 0, HIGIENE: 0, LIMPEZA: 0 };
  txs.filter(t => t.month === month && t.year === year)
     .forEach(t => { if (t.category in base) base[t.category] += Number(t.value); });
  base.total = Object.values(base).reduce((a, b) => a + b, 0);
  return base;
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────
export default function FeirinhaApp() {
  const [users, setUsers] = useState([]);
  const [txs,   setTxs]  = useState([]);
  const [me,    setMe]   = useState(null);
  const [view,  setView] = useState('auth');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([api.getUsers(), api.getTransactions()])
      .then(([u, t]) => { setUsers(u || []); setTxs(t || []); setReady(true); })
      .catch(() => setReady(true));
  }, []);

  const addUser = async user => {
    setUsers(prev => [...prev, user]);
    await api.saveUser(user);
  };

  const removeUser = async id => {
    setUsers(prev => prev.filter(u => u.id !== id));
    await api.deleteUser(id);
  };

  const addEntries = async entries => {
    const valid = entries.filter(e => e.value > 0).map(e => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      user_id: me.id, user_name: me.name, user_color: me.color,
      category: e.category, value: e.value,
      month: CUR_MONTH, year: CUR_YEAR,
      created_at: new Date().toISOString(),
    }));
    if (!valid.length) return;
    setTxs(prev => [...valid, ...prev]);
    await api.addTransactions(valid);
  };

  const deleteTx = async id => {
    setTxs(prev => prev.filter(t => t.id !== id));
    await api.deleteTransaction(id);
  };

  if (!ready) return (
    <div style={{ minHeight: '100vh', background: '#080810', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 52, marginBottom: 16 }}>🛒</div>
        <p style={{ color: '#8b5cf6', fontFamily: 'system-ui', fontSize: 16 }}>Carregando Feirinha...</p>
      </div>
    </div>
  );

  const ctx = { me, users, txs, setView, addUser, removeUser, addEntries, deleteTx,
                login:  u  => { setMe(u); setView('home'); },
                logout: () => { setMe(null); setView('auth'); } };

  return (
    <div style={{ fontFamily: "-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif", background: '#080810', minHeight: '100vh' }}>
      <div style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh', position: 'relative' }}>
        {view === 'auth'    && <AuthScreen    {...ctx} />}
        {view === 'home'    && <HomeScreen    {...ctx} />}
        {view === 'scan'    && <ScanScreen    {...ctx} />}
        {view === 'history' && <HistoryScreen {...ctx} />}
        {view === 'members' && <MembersScreen {...ctx} />}
      </div>
    </div>
  );
}

// ─── AUTH ─────────────────────────────────────────────────────────────────────
function AuthScreen({ users, login, addUser }) {
  const [step,  setStep]  = useState('list');
  const [who,   setWho]   = useState(null);
  const [pin,   setPin]   = useState('');
  const [name,  setName]  = useState('');
  const [npin,  setNpin]  = useState('');
  const [err,   setErr]   = useState('');
  const [shake, setShake] = useState(false);

  const doShake = () => { setShake(true); setTimeout(() => setShake(false), 500); };

  const tapKey = k => {
    if (k === '⌫') { setPin(p => p.slice(0, -1)); setErr(''); return; }
    if (pin.length >= 4) return;
    const next = pin + k;
    setPin(next);
    if (next.length === 4) {
      if (next === who.pin) login(who);
      else { setErr('PIN incorreto'); doShake(); setTimeout(() => setPin(''), 400); }
    }
  };

  const createUser = async () => {
    if (!name.trim()) { setErr('Digite seu nome'); return; }
    if (npin.length < 4) { setErr('PIN deve ter 4 dígitos'); return; }
    const u = {
      id: Date.now().toString(), name: name.trim(), pin: npin,
      color: AVATAR_COLORS[users.length % AVATAR_COLORS.length],
      created_at: new Date().toISOString(),
    };
    await addUser(u);
    login(u);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#080810', display: 'flex', flexDirection: 'column', padding: '0 24px' }}>
      <style>{`
        @keyframes shake { 0%,100%{transform:translateX(0)} 25%{transform:translateX(-8px)} 75%{transform:translateX(8px)} }
        @keyframes spin   { to { transform: rotate(360deg) } }
        @keyframes bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes pop    { 0%{transform:scale(0.5)} 60%{transform:scale(1.1)} 100%{transform:scale(1)} }
      `}</style>

      {/* Logo */}
      <div style={{ paddingTop: 64, paddingBottom: 40, textAlign: 'center' }}>
        <div style={{ width: 80, height: 80, borderRadius: 24, background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', boxShadow: '0 20px 40px rgba(124,58,237,0.3)' }}>
          <span style={{ fontSize: 36 }}>🛒</span>
        </div>
        <h1 style={{ color: 'white', fontSize: 32, fontWeight: 800, letterSpacing: -1, margin: 0 }}>Feirinha</h1>
        <p style={{ color: '#6b7280', fontSize: 14, marginTop: 4 }}>Controle de gastos em família</p>
      </div>

      {/* LIST */}
      {step === 'list' && (
        <div style={{ flex: 1 }}>
          {users.length > 0 ? (
            <>
              <p style={{ color: '#6b7280', fontSize: 14, textAlign: 'center', marginBottom: 20 }}>Quem está usando?</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                {users.map(u => (
                  <button key={u.id} onClick={() => { setWho(u); setPin(''); setErr(''); setStep('pin'); }} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: 16, borderRadius: 20, background: '#181828', border: '1px solid rgba(255,255,255,0.05)', cursor: 'pointer', color: 'white', textAlign: 'left', transition: 'transform 0.1s' }}
                    onMouseDown={e => e.currentTarget.style.transform = 'scale(0.97)'}
                    onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}>
                    <Avatar name={u.name} color={u.color} size={48} />
                    <span style={{ fontSize: 18, fontWeight: 600, flex: 1 }}>{u.name}</span>
                    <span style={{ color: '#4b5563', fontSize: 20 }}>›</span>
                  </button>
                ))}
              </div>
              <button onClick={() => { setStep('new'); setErr(''); setName(''); setNpin(''); }} style={{ width: '100%', padding: 14, borderRadius: 20, border: '1px solid rgba(255,255,255,0.08)', background: 'transparent', color: '#6b7280', fontSize: 14, cursor: 'pointer' }}>
                + Adicionar membro
              </button>
            </>
          ) : (
            <div style={{ textAlign: 'center' }}>
              <p style={{ color: '#6b7280', marginBottom: 32 }}>Nenhum membro cadastrado ainda.</p>
              <button onClick={() => setStep('new')} style={{ width: '100%', padding: 18, borderRadius: 20, background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: 'white', fontSize: 18, fontWeight: 700, cursor: 'pointer', border: 'none', boxShadow: '0 8px 24px rgba(124,58,237,0.3)' }}>
                Criar primeiro acesso
              </button>
            </div>
          )}
        </div>
      )}

      {/* PIN */}
      {step === 'pin' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <button onClick={() => { setStep('list'); setErr(''); }} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', marginBottom: 32, textAlign: 'left', fontSize: 16 }}>← Voltar</button>
          <div style={{ textAlign: 'center', marginBottom: 32 }}>
            <div style={{ margin: '0 auto 12px' }}><Avatar name={who?.name || ''} color={who?.color || '#7c3aed'} size={64} /></div>
            <p style={{ color: 'white', fontSize: 20, fontWeight: 600, margin: 0 }}>{who?.name}</p>
            <p style={{ color: '#6b7280', fontSize: 14, marginTop: 4 }}>Digite seu PIN de 4 dígitos</p>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 12, animation: shake ? 'shake 0.4s' : 'none' }}>
            {[0, 1, 2, 3].map(i => (
              <div key={i} style={{ width: 14, height: 14, borderRadius: '50%', transition: 'all 0.15s', background: pin.length > i ? '#8b5cf6' : 'rgba(255,255,255,0.1)', transform: pin.length > i ? 'scale(1.15)' : 'scale(1)' }} />
            ))}
          </div>
          {err && <p style={{ color: '#f87171', fontSize: 14, textAlign: 'center', marginBottom: 8 }}>{err}</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 10, maxWidth: 280, margin: '16px auto 0' }}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k, i) => (
              <button key={i} onClick={() => k !== '' && tapKey(String(k))} style={{ height: 64, borderRadius: 20, fontSize: 22, fontWeight: 500, background: k === '' ? 'transparent' : '#181828', border: k === '' ? 'none' : '1px solid rgba(255,255,255,0.05)', color: 'white', cursor: k === '' ? 'default' : 'pointer', transition: 'transform 0.08s', visibility: k === '' ? 'hidden' : 'visible' }}
                onMouseDown={e => k !== '' && (e.currentTarget.style.transform = 'scale(0.9)')}
                onMouseUp={e => (e.currentTarget.style.transform = 'scale(1)')}>
                {k}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* NEW USER */}
      {step === 'new' && (
        <div style={{ flex: 1 }}>
          <button onClick={() => { setStep('list'); setErr(''); }} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', marginBottom: 24, fontSize: 16 }}>← Voltar</button>
          <h2 style={{ color: 'white', fontSize: 22, fontWeight: 700, margin: '0 0 24px' }}>Novo membro</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
            <div>
              <label style={{ color: '#9ca3af', fontSize: 13, display: 'block', marginBottom: 8 }}>Seu nome</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Ex: Nicolas" style={{ width: '100%', background: '#181828', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: '14px 16px', color: 'white', fontSize: 16, outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => e.target.style.borderColor = '#7c3aed'} onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.08)'} />
            </div>
            <div>
              <label style={{ color: '#9ca3af', fontSize: 13, display: 'block', marginBottom: 8 }}>PIN de 4 dígitos</label>
              <input value={npin} onChange={e => setNpin(e.target.value.replace(/\D/g, '').slice(0, 4))} type="password" maxLength={4} placeholder="••••" style={{ width: '100%', background: '#181828', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: '14px 16px', color: 'white', fontSize: 24, textAlign: 'center', letterSpacing: '0.5em', outline: 'none', boxSizing: 'border-box' }}
                onFocus={e => e.target.style.borderColor = '#7c3aed'} onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.08)'} />
            </div>
          </div>
          {err && <p style={{ color: '#f87171', fontSize: 14, marginBottom: 12 }}>{err}</p>}
          <button onClick={createUser} style={{ width: '100%', padding: 18, borderRadius: 20, background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: 'white', fontSize: 18, fontWeight: 700, cursor: 'pointer', border: 'none', boxShadow: '0 8px 24px rgba(124,58,237,0.3)' }}>
            Entrar
          </button>
        </div>
      )}
    </div>
  );
}

// ─── HOME ─────────────────────────────────────────────────────────────────────
function HomeScreen({ me, txs, setView, logout }) {
  const s = monthSummary(txs, CUR_MONTH, CUR_YEAR);
  const recent = [...txs].filter(t => t.month === CUR_MONTH && t.year === CUR_YEAR).slice(0, 5);

  return (
    <div style={{ minHeight: '100vh', background: '#080810', paddingBottom: 110 }}>
      <div style={{ padding: '48px 24px 28px', background: 'linear-gradient(160deg,#1e0a4a 0%,#15123a 50%,#080810 100%)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div>
            <p style={{ color: '#a78bfa', fontSize: 14, margin: '0 0 2px' }}>Olá, {me.name} 👋</p>
            <h1 style={{ color: 'white', fontSize: 24, fontWeight: 800, margin: 0 }}>{MONTHS_FULL[CUR_MONTH - 1]} {CUR_YEAR}</h1>
          </div>
          <button onClick={logout} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            <Avatar name={me.name} color={me.color} size={42} />
          </button>
        </div>
        <div style={{ borderRadius: 24, padding: '20px 24px', background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <p style={{ color: '#a78bfa', fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase', margin: '0 0 4px' }}>Total do mês</p>
          <p style={{ color: 'white', fontSize: 44, fontWeight: 800, margin: '0 0 16px', letterSpacing: -2, lineHeight: 1 }}>{fmt(s.total)}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {Object.entries(CATS).map(([k, v]) => (
              <span key={k} style={{ fontSize: 12, padding: '4px 10px', borderRadius: 20, background: 'rgba(255,255,255,0.07)', color: '#d1d5db' }}>
                {v.emoji} {fmt(s[k])}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding: '20px 24px 0' }}>
        <p style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 12 }}>Categorias</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {Object.entries(CATS).map(([k, v]) => {
            const val = s[k] || 0;
            const pct = s.total ? (val / s.total * 100) : 0;
            return (
              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#181828', borderRadius: 18, padding: '12px 16px', border: '1px solid rgba(255,255,255,0.04)' }}>
                <span style={{ fontSize: 22, width: 28, flexShrink: 0 }}>{v.emoji}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ color: '#d1d5db', fontSize: 14 }}>{v.label}</span>
                    <span style={{ color: 'white', fontSize: 14, fontWeight: 700 }}>{fmt(val)}</span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', borderRadius: 4, width: `${pct}%`, background: v.color, transition: 'width 0.6s ease' }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ padding: '20px 24px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <p style={{ color: '#6b7280', fontSize: 12, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', margin: 0 }}>Recentes</p>
          <button onClick={() => setView('history')} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13 }}>Ver todos</button>
        </div>
        {recent.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {recent.map(t => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#181828', borderRadius: 16, padding: '12px 16px', border: '1px solid rgba(255,255,255,0.04)' }}>
                <span style={{ fontSize: 20 }}>{CATS[t.category]?.emoji}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ color: 'white', fontSize: 14, fontWeight: 500, margin: '0 0 2px' }}>{CATS[t.category]?.label}</p>
                  <p style={{ color: '#6b7280', fontSize: 12, margin: 0 }}>{t.user_name} · {new Date(t.created_at).toLocaleDateString('pt-BR')}</p>
                </div>
                <p style={{ color: 'white', fontWeight: 700, fontSize: 14, flexShrink: 0 }}>{fmt(t.value)}</p>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '40px 0', border: '2px dashed rgba(255,255,255,0.06)', borderRadius: 20 }}>
            <p style={{ fontSize: 40, margin: '0 0 8px' }}>📦</p>
            <p style={{ color: '#6b7280', fontWeight: 500, margin: '0 0 4px' }}>Nenhum lançamento ainda</p>
            <p style={{ color: '#4b5563', fontSize: 13, margin: 0 }}>Toque em + para adicionar</p>
          </div>
        )}
      </div>

      <BottomNav active="home" setView={setView} />
    </div>
  );
}

// ─── SCAN ─────────────────────────────────────────────────────────────────────
function ScanScreen({ setView, addEntries }) {
  const [step,   setStep]   = useState('upload');
  const [imgSrc, setImgSrc] = useState(null);
  const [b64,    setB64]    = useState(null);
  const [mime,   setMime]   = useState(null);
  const [edited, setEdited] = useState(null);
  const [err,    setErr]    = useState('');

  const onFile = e => {
    const f = e.target.files?.[0];
    if (!f) return;
    setMime(f.type); setErr('');
    const reader = new FileReader();
    reader.onload = ev => { setImgSrc(URL.createObjectURL(f)); setB64(ev.target.result.split(',')[1]); };
    reader.readAsDataURL(f);
  };

  const analyze = async () => {
    setStep('ai'); setErr('');
    try {
      const r = await api.analyze(b64, mime);
      setEdited({ ...r });
      setStep('review');
    } catch (e) {
      setErr('Não consegui ler o cupom. Tente uma foto mais nítida.');
      setStep('upload');
    }
  };

  const confirm = async () => {
    await addEntries(Object.keys(CATS).map(k => ({ category: k, value: parseFloat(edited?.[k]) || 0 })));
    setStep('ok');
    setTimeout(() => setView('home'), 2200);
  };

  const total = edited ? Object.keys(CATS).reduce((s, k) => s + (parseFloat(edited[k]) || 0), 0) : 0;

  return (
    <div style={{ minHeight: '100vh', background: '#080810', display: 'flex', flexDirection: 'column' }}>
      <style>{`
        @keyframes spin   { to { transform: rotate(360deg) } }
        @keyframes bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes pop    { 0%{transform:scale(0.5)} 60%{transform:scale(1.1)} 100%{transform:scale(1)} }
      `}</style>

      {step !== 'ok' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '48px 24px 16px' }}>
          <button onClick={() => setView('home')} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontSize: 24, lineHeight: 1, padding: 0 }}>‹</button>
          <h1 style={{ color: 'white', fontSize: 22, fontWeight: 700, margin: 0 }}>Nova compra</h1>
        </div>
      )}

      {/* UPLOAD */}
      {step === 'upload' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '0 24px 24px' }}>
          {!imgSrc ? (
            <label style={{ flex: 1, marginTop: 8, border: '2px dashed rgba(139,92,246,0.3)', borderRadius: 28, background: 'rgba(139,92,246,0.04)', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, position: 'relative', overflow: 'hidden' }}>
              <input type="file" accept="image/*" capture="environment" onChange={onFile} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%', height: '100%' }} />
              <div style={{ width: 80, height: 80, borderRadius: 24, background: 'rgba(139,92,246,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
                <span style={{ fontSize: 36 }}>📸</span>
              </div>
              <div style={{ textAlign: 'center', pointerEvents: 'none' }}>
                <p style={{ color: 'white', fontWeight: 600, fontSize: 18, margin: '0 0 4px' }}>Foto do cupom fiscal</p>
                <p style={{ color: '#6b7280', fontSize: 14, margin: 0 }}>Toque para abrir a câmera ou galeria</p>
              </div>
            </label>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
              <div style={{ flex: 1, borderRadius: 24, overflow: 'hidden', background: '#181828', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
                <img src={imgSrc} alt="cupom" style={{ maxWidth: '100%', maxHeight: 380, objectFit: 'contain', borderRadius: 20 }} />
              </div>
              {err && <p style={{ color: '#f87171', fontSize: 14, textAlign: 'center' }}>{err}</p>}
              <div style={{ display: 'flex', gap: 10 }}>
                <label style={{ flex: 1, padding: 16, borderRadius: 18, border: '1px solid rgba(255,255,255,0.1)', background: 'transparent', color: '#9ca3af', fontSize: 16, fontWeight: 500, cursor: 'pointer', textAlign: 'center', position: 'relative', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <input type="file" accept="image/*" onChange={onFile} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
                  Trocar
                </label>
                <button onClick={analyze} style={{ flex: 2, padding: 16, borderRadius: 18, background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: 'white', fontSize: 16, fontWeight: 700, cursor: 'pointer', border: 'none', boxShadow: '0 8px 24px rgba(124,58,237,0.3)' }}>
                  Analisar com IA ✨
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI PROCESSING */}
      {step === 'ai' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 32, padding: '0 24px' }}>
          <div style={{ position: 'relative', width: 120, height: 120 }}>
            <div style={{ width: 120, height: 120, borderRadius: '50%', background: 'rgba(139,92,246,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 52 }}>🤖</span>
            </div>
            <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '3px solid transparent', borderTopColor: '#8b5cf6', animation: 'spin 0.8s linear infinite' }} />
          </div>
          <div style={{ textAlign: 'center' }}>
            <p style={{ color: 'white', fontSize: 26, fontWeight: 700, margin: '0 0 8px' }}>Analisando...</p>
            <p style={{ color: '#9ca3af', margin: 0, lineHeight: 1.6 }}>A IA está lendo e categorizando<br />os itens do cupom fiscal</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {[0, 1, 2].map(i => (
              <div key={i} style={{ width: 8, height: 8, borderRadius: '50%', background: '#8b5cf6', animation: `bounce 0.8s ${i * 0.15}s infinite` }} />
            ))}
          </div>
        </div>
      )}

      {/* REVIEW */}
      {step === 'review' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '0 24px 24px', overflowY: 'auto' }}>
          <p style={{ color: '#6b7280', fontSize: 14, marginBottom: 16 }}>Verifique os valores antes de confirmar</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
            {Object.entries(CATS).map(([k, v]) => (
              <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#181828', borderRadius: 20, padding: '14px 16px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <span style={{ fontSize: 24, width: 32, flexShrink: 0 }}>{v.emoji}</span>
                <span style={{ flex: 1, color: 'white', fontWeight: 500 }}>{v.label}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ color: '#6b7280', fontSize: 13 }}>R$</span>
                  <input value={(parseFloat(edited?.[k]) || 0).toFixed(2)}
                    onChange={e => setEdited(r => ({ ...r, [k]: parseFloat(e.target.value) || 0 }))}
                    type="number" step="0.01" min="0" style={{ width: 90, background: '#252545', borderRadius: 12, padding: '8px 10px', color: 'white', textAlign: 'right', fontSize: 15, fontWeight: 700, border: '1px solid rgba(255,255,255,0.08)', outline: 'none' }} />
                </div>
              </div>
            ))}
            {(edited?.nao_categorizado > 0) && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#181828', borderRadius: 20, padding: '14px 16px', opacity: 0.45 }}>
                <span style={{ fontSize: 24 }}>❓</span>
                <div style={{ flex: 1 }}>
                  <p style={{ color: 'white', fontSize: 14, margin: '0 0 2px' }}>Não categorizado</p>
                  <p style={{ color: '#6b7280', fontSize: 12, margin: 0 }}>Não será lançado</p>
                </div>
                <span style={{ color: '#9ca3af', fontSize: 14 }}>{fmt(edited.nao_categorizado)}</span>
              </div>
            )}
          </div>
          <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)', borderRadius: 18, padding: '14px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <span style={{ color: '#c4b5fd', fontSize: 15 }}>Total a lançar</span>
            <span style={{ color: 'white', fontWeight: 800, fontSize: 22 }}>{fmt(total)}</span>
          </div>
          <button onClick={confirm} style={{ padding: 18, borderRadius: 20, background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', color: 'white', fontSize: 18, fontWeight: 700, cursor: 'pointer', border: 'none', boxShadow: '0 8px 24px rgba(124,58,237,0.3)' }}>
            Confirmar lançamento
          </button>
        </div>
      )}

      {/* SUCCESS */}
      {step === 'ok' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 20 }}>
          <div style={{ width: 120, height: 120, borderRadius: '50%', background: 'rgba(34,197,94,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pop 0.5s ease' }}>
            <span style={{ fontSize: 60 }}>✅</span>
          </div>
          <div style={{ textAlign: 'center' }}>
            <p style={{ color: 'white', fontSize: 32, fontWeight: 800, margin: '0 0 8px' }}>Lançado!</p>
            <p style={{ color: '#6b7280', margin: 0 }}>Compra registrada com sucesso</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── HISTORY ──────────────────────────────────────────────────────────────────
function HistoryScreen({ txs, setView, deleteTx }) {
  const [month, setMonth] = useState(CUR_MONTH);
  const [year,  setYear]  = useState(CUR_YEAR);
  const [del,   setDel]   = useState(null);

  const s    = monthSummary(txs, month, year);
  const list = [...txs].filter(t => t.month === month && t.year === year)
                       .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const chartData = Object.entries(CATS).map(([k, v]) => ({
    name: v.emoji, full: v.label, value: +(s[k] || 0).toFixed(2), fill: v.color,
  }));

  const isNow = month === CUR_MONTH && year === CUR_YEAR;
  const prev  = () => { if (month === 1) { setMonth(12); setYear(y => y - 1); } else setMonth(m => m - 1); };
  const next  = () => { if (isNow) return; if (month === 12) { setMonth(1); setYear(y => y + 1); } else setMonth(m => m + 1); };

  return (
    <div style={{ minHeight: '100vh', background: '#080810', paddingBottom: 110 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '48px 24px 20px' }}>
        <button onClick={() => setView('home')} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontSize: 24, padding: 0 }}>‹</button>
        <h1 style={{ color: 'white', fontSize: 22, fontWeight: 700, margin: 0 }}>Histórico</h1>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', marginBottom: 20 }}>
        <button onClick={prev} style={{ width: 44, height: 44, borderRadius: 14, background: '#181828', border: '1px solid rgba(255,255,255,0.05)', color: 'white', fontSize: 20, cursor: 'pointer' }}>‹</button>
        <div style={{ textAlign: 'center' }}>
          <p style={{ color: 'white', fontWeight: 700, fontSize: 20, margin: 0 }}>{MONTHS_FULL[month - 1]}</p>
          <p style={{ color: '#6b7280', fontSize: 13, margin: 0 }}>{year}</p>
        </div>
        <button onClick={next} style={{ width: 44, height: 44, borderRadius: 14, background: '#181828', border: '1px solid rgba(255,255,255,0.05)', color: 'white', fontSize: 20, cursor: 'pointer', opacity: isNow ? 0.25 : 1 }}>›</button>
      </div>

      <div style={{ margin: '0 24px 16px', background: '#181828', borderRadius: 20, padding: '16px 20px', textAlign: 'center', border: '1px solid rgba(255,255,255,0.05)' }}>
        <p style={{ color: '#6b7280', fontSize: 11, letterSpacing: '0.15em', textTransform: 'uppercase', margin: '0 0 4px' }}>Total do mês</p>
        <p style={{ color: 'white', fontSize: 36, fontWeight: 800, margin: 0 }}>{fmt(s.total)}</p>
      </div>

      {s.total > 0 && (
        <div style={{ margin: '0 24px 16px', background: '#181828', borderRadius: 20, padding: 16, border: '1px solid rgba(255,255,255,0.05)' }}>
          <p style={{ color: '#6b7280', fontSize: 13, margin: '0 0 12px' }}>Por categoria</p>
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -18, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fill: '#9ca3af', fontSize: 20 }} />
              <YAxis tick={{ fill: '#6b7280', fontSize: 10 }} tickFormatter={v => `R$${v}`} />
              <Tooltip formatter={(v, _, p) => [fmt(v), p.payload.full]} contentStyle={{ background: '#1f1f35', border: 'none', borderRadius: 12, color: 'white', fontSize: 13 }} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
              <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                {chartData.map((d, i) => <Cell key={i} fill={d.fill} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div style={{ margin: '0 24px 16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {Object.entries(CATS).map(([k, v]) => (
          <div key={k} style={{ background: '#181828', borderRadius: 18, padding: 14, display: 'flex', alignItems: 'center', gap: 10, border: '1px solid rgba(255,255,255,0.05)' }}>
            <span style={{ fontSize: 22 }}>{v.emoji}</span>
            <div>
              <p style={{ color: '#6b7280', fontSize: 12, margin: '0 0 2px' }}>{v.label}</p>
              <p style={{ color: 'white', fontWeight: 700, fontSize: 15, margin: 0 }}>{fmt(s[k])}</p>
            </div>
          </div>
        ))}
      </div>

      <div style={{ padding: '0 24px' }}>
        {list.length > 0 && <p style={{ color: '#4b5563', fontSize: 13, marginBottom: 10 }}>{list.length} lançamento{list.length > 1 ? 's' : ''}</p>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {list.map(t => (
            <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#181828', borderRadius: 16, padding: '12px 16px', border: '1px solid rgba(255,255,255,0.04)' }}>
              <span style={{ fontSize: 20 }}>{CATS[t.category]?.emoji}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ color: 'white', fontSize: 14, fontWeight: 500, margin: '0 0 2px' }}>{CATS[t.category]?.label}</p>
                <p style={{ color: '#6b7280', fontSize: 12, margin: 0 }}>{t.user_name} · {new Date(t.created_at).toLocaleDateString('pt-BR')}</p>
              </div>
              <p style={{ color: 'white', fontWeight: 700, fontSize: 14, flexShrink: 0, marginRight: 8 }}>{fmt(t.value)}</p>
              <button onClick={() => setDel(t)} style={{ width: 28, height: 28, borderRadius: 10, background: 'rgba(248,113,113,0.1)', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 14, flexShrink: 0 }}>✕</button>
            </div>
          ))}
        </div>
        {list.length === 0 && <div style={{ textAlign: 'center', padding: '48px 0' }}><p style={{ color: '#4b5563' }}>Nenhum lançamento nesse mês</p></div>}
      </div>

      {del && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50, padding: 24 }}>
          <div style={{ background: '#181828', borderRadius: 24, padding: 24, width: '100%', maxWidth: 400, border: '1px solid rgba(255,255,255,0.08)' }}>
            <p style={{ color: 'white', fontWeight: 700, fontSize: 18, margin: '0 0 8px' }}>Excluir lançamento?</p>
            <p style={{ color: '#6b7280', fontSize: 14, margin: '0 0 20px' }}>{CATS[del.category]?.emoji} {CATS[del.category]?.label} — {fmt(del.value)}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDel(null)} style={{ flex: 1, padding: 14, borderRadius: 16, background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: '#9ca3af', cursor: 'pointer' }}>Cancelar</button>
              <button onClick={async () => { await deleteTx(del.id); setDel(null); }} style={{ flex: 1, padding: 14, borderRadius: 16, background: '#dc2626', color: 'white', fontWeight: 700, cursor: 'pointer', border: 'none' }}>Excluir</button>
            </div>
          </div>
        </div>
      )}

      <BottomNav active="history" setView={setView} />
    </div>
  );
}

// ─── MEMBERS ──────────────────────────────────────────────────────────────────
function MembersScreen({ users, removeUser, setView, me, logout }) {
  const [del, setDel] = useState(null);

  const doRemove = async u => {
    await removeUser(u.id);
    if (u.id === me.id) logout();
    else setDel(null);
  };

  return (
    <div style={{ minHeight: '100vh', background: '#080810', paddingBottom: 110 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '48px 24px 20px' }}>
        <button onClick={() => setView('home')} style={{ color: '#8b5cf6', background: 'none', border: 'none', cursor: 'pointer', fontSize: 24, padding: 0 }}>‹</button>
        <h1 style={{ color: 'white', fontSize: 22, fontWeight: 700, margin: 0 }}>Membros da família</h1>
      </div>
      <div style={{ padding: '0 24px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {users.map(u => (
          <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 14, background: '#181828', borderRadius: 20, padding: 16, border: '1px solid rgba(255,255,255,0.05)' }}>
            <Avatar name={u.name} color={u.color} size={48} />
            <div style={{ flex: 1 }}>
              <p style={{ color: 'white', fontWeight: 600, fontSize: 16, margin: '0 0 2px' }}>{u.name}</p>
              {u.id === me.id && <p style={{ color: '#8b5cf6', fontSize: 12, margin: 0 }}>Você</p>}
            </div>
            {u.id !== me.id && (
              <button onClick={() => setDel(u)} style={{ width: 36, height: 36, borderRadius: 12, background: 'rgba(248,113,113,0.1)', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 16 }}>✕</button>
            )}
          </div>
        ))}
      </div>

      {del && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', zIndex: 50, padding: 24 }}>
          <div style={{ background: '#181828', borderRadius: 24, padding: 24, width: '100%', maxWidth: 400, border: '1px solid rgba(255,255,255,0.08)' }}>
            <p style={{ color: 'white', fontWeight: 700, fontSize: 18, margin: '0 0 8px' }}>Remover {del.name}?</p>
            <p style={{ color: '#6b7280', fontSize: 14, margin: '0 0 20px' }}>Essa ação não pode ser desfeita.</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setDel(null)} style={{ flex: 1, padding: 14, borderRadius: 16, background: 'transparent', border: '1px solid rgba(255,255,255,0.1)', color: '#9ca3af', cursor: 'pointer' }}>Cancelar</button>
              <button onClick={() => doRemove(del)} style={{ flex: 1, padding: 14, borderRadius: 16, background: '#dc2626', color: 'white', fontWeight: 700, cursor: 'pointer', border: 'none' }}>Remover</button>
            </div>
          </div>
        </div>
      )}
      <BottomNav active="members" setView={setView} />
    </div>
  );
}

// ─── BOTTOM NAV ───────────────────────────────────────────────────────────────
function BottomNav({ active, setView }) {
  return (
    <div style={{ position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, background: 'rgba(10,10,18,0.92)', backdropFilter: 'blur(20px)', borderTop: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'flex-end', padding: '10px 32px 20px', boxSizing: 'border-box', zIndex: 40 }}>
      <button onClick={() => setView('home')} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', paddingBottom: 4 }}>
        <span style={{ fontSize: 22 }}>🏠</span>
        <span style={{ fontSize: 11, color: active === 'home' ? '#8b5cf6' : '#4b5563', fontWeight: active === 'home' ? 600 : 400 }}>Início</span>
      </button>
      <button onClick={() => setView('scan')} style={{ width: 60, height: 60, borderRadius: '50%', marginBottom: 8, background: 'linear-gradient(135deg,#7c3aed,#4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: 'none', boxShadow: '0 0 0 4px rgba(124,58,237,0.15), 0 8px 24px rgba(124,58,237,0.4)' }}>
        <span style={{ color: 'white', fontSize: 32, fontWeight: 300, lineHeight: 1, marginTop: -2 }}>+</span>
      </button>
      <button onClick={() => setView('history')} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', paddingBottom: 4 }}>
        <span style={{ fontSize: 22 }}>📊</span>
        <span style={{ fontSize: 11, color: active === 'history' ? '#8b5cf6' : '#4b5563', fontWeight: active === 'history' ? 600 : 400 }}>Histórico</span>
      </button>
    </div>
  );
}

// ─── AVATAR ───────────────────────────────────────────────────────────────────
function Avatar({ name, color, size }) {
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: color, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, fontSize: size * 0.38, userSelect: 'none' }}>
      {(name || '?')[0].toUpperCase()}
    </div>
  );
}
