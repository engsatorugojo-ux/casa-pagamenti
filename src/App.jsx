import React, { useState, useEffect, useCallback } from 'react';

const API = '/api';
const CATEGORIES = ['Streaming', 'Utenze', 'Internet', 'Affitto', 'Assicurazione', 'Altro'];
const FREQUENCIES = ['mensile', 'bimestrale', 'trimestrale', 'annuale'];
const FREQ_LABELS = { mensile: 'Mensile', bimestrale: 'Bimestrale', trimestrale: 'Trimestrale', annuale: 'Annuale' };
const HOUSE_ICONS = ['🏠', '🏡', '🏢', '🏘️', '🏰', '🏗️', '🛖', '⛺'];
const CATEGORY_ICONS = { Streaming: '📺', Utenze: '💡', Internet: '🌐', Affitto: '🏠', Assicurazione: '🛡️', Altro: '📋' };

const C = {
  cream: '#F5F0E8', navy: '#1A2744', amber: '#E8A838', red: '#D04B3C', green: '#2D7D4F',
  navyLight: '#2A3A5C', navyDark: '#0F1A30', creamDark: '#E8E0D0', creamLight: '#FAF7F2',
};

const fmt = (n) => new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(n);
const today = () => new Date();
const pad = (n) => String(n).padStart(2, '0');
const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

let _token = null;
function setToken(t) { _token = t; }
function getToken() { return _token; }

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    headers, ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401) {
    setToken(null);
    window.dispatchEvent(new Event('auth-expired'));
    throw new Error('Sessione scaduta');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Errore API');
  }
  return res.json();
}

function monthlyEquivalent(amount, freq) {
  switch (freq) {
    case 'mensile': return amount;
    case 'bimestrale': return amount / 2;
    case 'trimestrale': return amount / 3;
    case 'annuale': return amount / 12;
    default: return amount;
  }
}

// ─── Auth Screen ─────────────────────────────────────────────────────────────
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    if (!email || !password) { setError('Inserisci email e password'); return; }
    if (mode === 'register' && password.length < 6) { setError('La password deve avere almeno 6 caratteri'); return; }
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login' ? { email, password } : { email, password, name };
      const data = await api(endpoint, { method: 'POST', body });
      onAuth(data.token, data.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => { if (e.key === 'Enter') handleSubmit(); };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: C.cream, fontFamily: 'DM Sans, sans-serif' }}>
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -right-32 w-96 h-96 rounded-full opacity-[0.03]" style={{ background: C.navy }} />
        <div className="absolute -bottom-48 -left-48 w-[500px] h-[500px] rounded-full opacity-[0.03]" style={{ background: C.amber }} />
      </div>
      <div className="w-full max-w-md relative">
        <div className="text-center mb-8">
          <div className="text-5xl mb-4">🏛️</div>
          <h1 className="text-3xl font-bold" style={{ color: C.navy, fontFamily: 'Playfair Display, serif' }}>Casa Pagamenti</h1>
          <p className="text-sm mt-2 opacity-50" style={{ color: C.navy }}>Gestione intelligente delle spese domestiche</p>
        </div>
        <div className="rounded-2xl shadow-xl overflow-hidden" style={{ background: 'white' }}>
          <div className="flex" style={{ borderBottom: `1px solid ${C.creamDark}` }}>
            {[{ id: 'login', label: 'Accedi' }, { id: 'register', label: 'Registrati' }].map(tab => (
              <button key={tab.id} onClick={() => { setMode(tab.id); setError(''); }}
                className="flex-1 py-4 text-sm font-semibold transition-all relative"
                style={{ color: mode === tab.id ? C.navy : `${C.navy}50` }}>
                {tab.label}
                {mode === tab.id && <div className="absolute bottom-0 left-1/4 right-1/4 h-[3px] rounded-t-full" style={{ background: C.amber }} />}
              </button>
            ))}
          </div>
          <div className="p-6 space-y-4">
            {error && (
              <div className="px-4 py-3 rounded-xl text-sm font-medium flex items-center gap-2" style={{ background: `${C.red}10`, color: C.red }}>
                <span>⚠️</span> {error}
              </div>
            )}
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50" style={{ color: C.navy }}>Nome (opzionale)</label>
                <input type="text" value={name} onChange={e => setName(e.target.value)} onKeyDown={handleKeyDown}
                  placeholder="Mario Rossi" className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all focus:ring-2"
                  style={{ background: C.cream, border: `1px solid ${C.creamDark}`, color: C.navy }} />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50" style={{ color: C.navy }}>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={handleKeyDown}
                placeholder="mario@esempio.it" className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all focus:ring-2"
                style={{ background: C.cream, border: `1px solid ${C.creamDark}`, color: C.navy }} />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50" style={{ color: C.navy }}>Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)} onKeyDown={handleKeyDown}
                placeholder={mode === 'register' ? 'Minimo 6 caratteri' : '••••••••'}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all focus:ring-2"
                style={{ background: C.cream, border: `1px solid ${C.creamDark}`, color: C.navy }} />
            </div>
            <button onClick={handleSubmit} disabled={loading}
              className="w-full py-3.5 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 disabled:opacity-50 shadow-lg"
              style={{ background: C.navy }}>
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Caricamento...
                </span>
              ) : mode === 'login' ? 'Accedi' : 'Crea Account'}
            </button>
          </div>
        </div>
        <p className="text-center text-xs mt-6 opacity-40" style={{ color: C.navy }}>© {new Date().getFullYear()} Casa Pagamenti · Made in Italia 🇮🇹</p>
      </div>
    </div>
  );
}

// ─── App Root ────────────────────────────────────────────────────────────────
export default function App() {
  const [token, setTokenState] = useState(null);
  const [user, setUser] = useState(null);

  const handleAuth = (newToken, userData) => {
    setToken(newToken);
    setTokenState(newToken);
    setUser(userData);
  };

  const handleLogout = () => {
    setToken(null);
    setTokenState(null);
    setUser(null);
  };

  useEffect(() => {
    const handler = () => handleLogout();
    window.addEventListener('auth-expired', handler);
    return () => window.removeEventListener('auth-expired', handler);
  }, []);

  if (!token) return <AuthScreen onAuth={handleAuth} />;
  return <MainApp user={user} onLogout={handleLogout} />;
}

// ─── Main App ────────────────────────────────────────────────────────────────
function MainApp({ user, onLogout }) {
  const [houses, setHouses] = useState([]);
  const [bills, setBills] = useState([]);
  const [payments, setPayments] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [selectedHouse, setSelectedHouse] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [modal, setModal] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchAll = useCallback(async () => {
    try {
      const [h, b, d] = await Promise.all([api('/houses'), api('/bills'), api('/dashboard')]);
      setHouses(h);
      setBills(b);
      setDashboard(d);
      const now = today();
      const p = await api(`/payments?month=${now.getMonth() + 1}&year=${now.getFullYear()}`);
      setPayments(p);
    } catch (e) {
      console.error(e);
      showToast('Errore nel caricamento dei dati', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleSaveHouse = async (data) => {
    try {
      if (data.id) {
        await api(`/houses/${data.id}`, { method: 'PUT', body: data });
        showToast('Casa aggiornata');
      } else {
        await api('/houses', { method: 'POST', body: data });
        showToast('Casa aggiunta! Ora puoi aggiungere abbonamenti.');
      }
      setModal(null);
      fetchAll();
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleDeleteHouse = (id, name) => {
    setConfirmDialog({
      title: 'Eliminare questa casa?',
      message: `Sei sicuro di voler eliminare "${name}" e tutti i suoi abbonamenti?`,
      onConfirm: async () => {
        await api(`/houses/${id}`, { method: 'DELETE' });
        if (selectedHouse === id) setSelectedHouse(null);
        setConfirmDialog(null);
        showToast('Casa eliminata');
        fetchAll();
      }
    });
  };

  const handleSaveBill = async (data) => {
    try {
      if (data.id) {
        await api(`/bills/${data.id}`, { method: 'PUT', body: data });
        showToast('Abbonamento aggiornato');
      } else {
        await api('/bills', { method: 'POST', body: data });
        showToast('Abbonamento aggiunto ✓');
      }
      setModal(null);
      // Switch to bills tab so user sees the new entry
      setActiveTab('bills');
      fetchAll();
    } catch (e) { showToast(e.message, 'error'); }
  };

  const handleDeleteBill = (id, name) => {
    setConfirmDialog({
      title: 'Eliminare questo abbonamento?',
      message: `Sei sicuro di voler eliminare "${name}"?`,
      onConfirm: async () => {
        await api(`/bills/${id}`, { method: 'DELETE' });
        setConfirmDialog(null);
        showToast('Abbonamento eliminato');
        fetchAll();
      }
    });
  };

  const handleMarkPaid = async (bill) => {
    const now = today();
    try {
      await api('/payments', {
        method: 'POST',
        body: { bill_id: bill.id, paid_date: toDateStr(now), period_month: now.getMonth() + 1, period_year: now.getFullYear(), amount: bill.amount }
      });
      showToast(`${bill.name} segnato come pagato ✓`);
      fetchAll();
    } catch (e) {
      if (e.message.includes('Già')) showToast('Già pagato per questo periodo', 'error');
      else showToast(e.message, 'error');
    }
  };

  const handleUndoPayment = (paymentId, billName) => {
    setConfirmDialog({
      title: 'Annullare pagamento?',
      message: `Vuoi rimuovere il pagamento per "${billName}"?`,
      onConfirm: async () => {
        await api(`/payments/${paymentId}`, { method: 'DELETE' });
        setConfirmDialog(null);
        showToast('Pagamento annullato');
        fetchAll();
      }
    });
  };

  const openAddBill = () => {
    if (houses.length === 0) {
      showToast('Prima aggiungi una casa!', 'error');
      setModal({ type: 'house', data: null });
      return;
    }
    setModal({ type: 'bill', data: selectedHouse ? { house_id: selectedHouse } : null });
  };

  const filteredBills = bills.filter(b => {
    if (selectedHouse && b.house_id !== selectedHouse) return false;
    if (filterCategory && b.category !== filterCategory) return false;
    if (search && !b.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterStatus) {
      const detail = dashboard?.bills_detail?.find(d => d.id === b.id);
      if (filterStatus === 'paid' && detail?.status !== 'paid') return false;
      if (filterStatus === 'unpaid' && detail?.status === 'paid') return false;
      if (filterStatus === 'overdue' && detail?.status !== 'overdue') return false;
    }
    return true;
  });

  const getBillStatus = (billId) => dashboard?.bills_detail?.find(d => d.id === billId)?.status || 'upcoming';
  const getPaymentForBill = (billId) => payments.find(p => p.bill_id === billId);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: C.cream, fontFamily: 'DM Sans, sans-serif' }}>
        <div className="text-center">
          <div className="text-5xl mb-4 animate-pulse">🏠</div>
          <h1 className="text-2xl font-bold" style={{ color: C.navy, fontFamily: 'Playfair Display, serif' }}>Casa Pagamenti</h1>
          <p className="mt-2" style={{ color: C.navyLight }}>Caricamento...</p>
        </div>
      </div>
    );
  }

  // ─── Empty State (no houses yet) ───────────────────────────────────────────
  if (houses.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: C.cream, fontFamily: 'DM Sans, sans-serif', color: C.navy }}>
        {toast && (
          <div className="fixed top-4 right-4 z-[100] animate-slide-in">
            <div className="px-5 py-3 rounded-xl shadow-lg text-white text-sm font-medium flex items-center gap-2"
                 style={{ background: toast.type === 'error' ? C.red : C.green }}>
              <span>{toast.type === 'error' ? '✕' : '✓'}</span> {toast.msg}
            </div>
          </div>
        )}
        {modal && <Modal modal={modal} setModal={setModal} houses={houses} onSaveBill={handleSaveBill} onSaveHouse={handleSaveHouse} />}

        <div className="w-full max-w-lg text-center">
          <div className="text-6xl mb-6">🏠</div>
          <h1 className="text-3xl font-bold mb-3" style={{ fontFamily: 'Playfair Display, serif' }}>Benvenuto{user?.name ? `, ${user.name}` : ''}!</h1>
          <p className="text-base opacity-60 mb-2">Inizia aggiungendo la tua prima casa o proprietà.</p>
          <p className="text-sm opacity-40 mb-8">Potrai poi aggiungere abbonamenti, bollette e tracciare i pagamenti per ogni casa.</p>

          <div className="rounded-2xl p-8 mb-6" style={{ background: 'white', boxShadow: '0 2px 12px rgba(26,39,68,0.08)' }}>
            <div className="flex flex-col items-center gap-4">
              <div className="flex gap-3">
                {['🏡', '🏢', '🏘️'].map((icon, i) => (
                  <div key={i} className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl" style={{ background: `${C.amber}15` }}>{icon}</div>
                ))}
              </div>
              <div>
                <h3 className="font-bold text-lg mb-1" style={{ fontFamily: 'Playfair Display, serif' }}>Come funziona</h3>
                <div className="text-sm opacity-60 space-y-1">
                  <p>① Aggiungi una casa (es. "Casa Milano")</p>
                  <p>② Inserisci gli abbonamenti e le bollette</p>
                  <p>③ Segna i pagamenti e tieni tutto sotto controllo</p>
                </div>
              </div>
            </div>
          </div>

          <button onClick={() => setModal({ type: 'house', data: null })}
            className="px-8 py-4 rounded-2xl text-base font-bold text-white transition-all hover:opacity-90 shadow-lg"
            style={{ background: C.navy }}>
            🏠 Aggiungi la tua prima casa
          </button>

          <div className="mt-6">
            <button onClick={onLogout} className="text-sm opacity-40 hover:opacity-70 transition-all">Esci dall'account</button>
          </div>
        </div>

        <style>{`
          @keyframes slide-in { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
          .animate-slide-in { animation: slide-in 0.3s ease-out; }
        `}</style>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex" style={{ background: C.cream, fontFamily: 'DM Sans, sans-serif', color: C.navy }}>
      {toast && (
        <div className="fixed top-4 right-4 z-[100] animate-slide-in">
          <div className="px-5 py-3 rounded-xl shadow-lg text-white text-sm font-medium flex items-center gap-2"
               style={{ background: toast.type === 'error' ? C.red : C.green }}>
            <span>{toast.type === 'error' ? '✕' : '✓'}</span> {toast.msg}
          </div>
        </div>
      )}

      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(26,39,68,0.5)' }}>
          <div className="rounded-2xl shadow-2xl p-6 max-w-sm w-full" style={{ background: C.creamLight }}>
            <h3 className="text-lg font-bold mb-2" style={{ fontFamily: 'Playfair Display, serif' }}>{confirmDialog.title}</h3>
            <p className="text-sm mb-6 opacity-70">{confirmDialog.message}</p>
            <div className="flex gap-3 justify-end">
              <button className="px-4 py-2 rounded-lg text-sm font-medium transition-all hover:opacity-80" style={{ background: C.creamDark }} onClick={() => setConfirmDialog(null)}>Annulla</button>
              <button className="px-4 py-2 rounded-lg text-sm font-medium text-white transition-all hover:opacity-80" style={{ background: C.red }} onClick={confirmDialog.onConfirm}>Conferma</button>
            </div>
          </div>
        </div>
      )}

      {modal && <Modal modal={modal} setModal={setModal} houses={houses} onSaveBill={handleSaveBill} onSaveHouse={handleSaveHouse} />}

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-40 px-4 py-3 flex items-center justify-between shadow-sm" style={{ background: C.navy }}>
        <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-white p-1">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <h1 className="text-white font-bold" style={{ fontFamily: 'Playfair Display, serif' }}>Casa Pagamenti</h1>
        <button onClick={() => setShowUserMenu(!showUserMenu)} className="text-white/70 hover:text-white p-1">
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: `${C.amber}40` }}>
            {(user?.name || user?.email || '?')[0].toUpperCase()}
          </div>
        </button>
      </div>

      {sidebarOpen && <div className="lg:hidden fixed inset-0 z-40" style={{ background: 'rgba(0,0,0,0.4)' }} onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed lg:static z-40 top-0 left-0 h-full w-72 transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} flex flex-col shadow-xl lg:shadow-none`}
        style={{ background: C.navy }}>
        <div className="p-6 pb-4">
          <h1 className="text-xl font-bold text-white flex items-center gap-2" style={{ fontFamily: 'Playfair Display, serif' }}>
            <span className="text-2xl">🏛️</span> Casa Pagamenti
          </h1>
          <p className="text-xs mt-1" style={{ color: 'rgba(255,255,255,0.5)' }}>Gestione abbonamenti e bollette</p>
        </div>
        <div className="px-4 mb-2">
          <div className="text-xs font-semibold uppercase tracking-wider mb-3 px-2" style={{ color: 'rgba(255,255,255,0.4)' }}>Le tue case</div>
        </div>
        <div className="flex-1 overflow-y-auto px-3 space-y-1">
          <button onClick={() => { setSelectedHouse(null); setSidebarOpen(false); }}
            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-3 ${!selectedHouse ? 'text-white' : 'hover:bg-white/5'}`}
            style={!selectedHouse ? { background: 'rgba(232,168,56,0.2)', color: C.amber } : { color: 'rgba(255,255,255,0.7)' }}>
            <span className="text-lg">🏘️</span><span>Tutte le case</span>
          </button>
          {houses.map(h => (
            <div key={h.id} className="group flex items-center">
              <button onClick={() => { setSelectedHouse(h.id); setSidebarOpen(false); }}
                className={`flex-1 text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-all flex items-center gap-3 ${selectedHouse === h.id ? 'text-white' : 'hover:bg-white/5'}`}
                style={selectedHouse === h.id ? { background: 'rgba(232,168,56,0.2)', color: C.amber } : { color: 'rgba(255,255,255,0.7)' }}>
                <span className="text-lg">{h.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="truncate">{h.name}</div>
                  <div className="text-xs opacity-50">{h.bill_count} abb. · {fmt(h.monthly_total)}/mese</div>
                </div>
              </button>
              <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-0.5 mr-1">
                <button onClick={() => setModal({ type: 'house', data: h })} className="p-1 rounded text-white/40 hover:text-white/80 hover:bg-white/10 text-xs">✏️</button>
                <button onClick={() => handleDeleteHouse(h.id, h.name)} className="p-1 rounded text-white/40 hover:text-red-400 hover:bg-white/10 text-xs">🗑️</button>
              </div>
            </div>
          ))}
        </div>
        <div className="p-4 space-y-2">
          <button onClick={() => setModal({ type: 'house', data: null })}
            className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90 flex items-center justify-center gap-2"
            style={{ background: 'rgba(232,168,56,0.15)', color: C.amber }}>
            <span className="text-lg">+</span> Aggiungi Casa
          </button>
          <div className="hidden lg:block pt-2" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
            <div className="flex items-center gap-3 px-2 py-2">
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold" style={{ background: `${C.amber}30`, color: C.amber }}>
                {(user?.name || user?.email || '?')[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-white/80 truncate">{user?.name || 'Utente'}</div>
                <div className="text-xs text-white/40 truncate">{user?.email}</div>
              </div>
              <button onClick={onLogout} className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/10 transition-all" title="Esci">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 lg:ml-0 pt-14 lg:pt-0">
        {showUserMenu && (
          <div className="lg:hidden fixed top-14 right-2 z-50 rounded-xl shadow-xl p-3 min-w-[200px]" style={{ background: 'white' }}>
            <div className="px-3 py-2 text-sm font-medium">{user?.name || 'Utente'}</div>
            <div className="px-3 py-1 text-xs opacity-50 mb-2">{user?.email}</div>
            <button onClick={() => { setShowUserMenu(false); onLogout(); }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-red-50 transition-all flex items-center gap-2" style={{ color: C.red }}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>Esci
            </button>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="sticky top-14 lg:top-0 z-30 border-b" style={{ background: C.creamLight, borderColor: C.creamDark }}>
          <div className="max-w-6xl mx-auto px-4 lg:px-8">
            <div className="flex items-center justify-between">
              <div className="flex gap-1 py-2">
                {[
                  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
                  { id: 'bills', label: 'Abbonamenti', icon: '📋' },
                  { id: 'history', label: 'Storico', icon: '📜' },
                ].map(tab => (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${activeTab === tab.id ? 'shadow-sm' : 'hover:bg-black/5'}`}
                    style={activeTab === tab.id ? { background: C.navy, color: 'white' } : {}}>
                    <span className="hidden sm:inline">{tab.icon}</span> {tab.label}
                  </button>
                ))}
              </div>
              {/* Always show "add bill" button — on every tab */}
              <button onClick={openAddBill}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 flex items-center gap-2 shadow-md"
                style={{ background: C.amber }}>
                <span>+</span> <span className="hidden sm:inline">Nuovo Abbonamento</span>
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 lg:px-8 py-6">
          <div className="mb-6">
            <h2 className="text-2xl lg:text-3xl font-bold" style={{ fontFamily: 'Playfair Display, serif' }}>
              {selectedHouse ? houses.find(h => h.id === selectedHouse)?.name : 'Panoramica Generale'}
            </h2>
            {selectedHouse && <p className="text-sm mt-1 opacity-50">{houses.find(h => h.id === selectedHouse)?.address}</p>}
          </div>

          {activeTab === 'dashboard' && <DashboardView dashboard={dashboard} houses={houses} selectedHouse={selectedHouse}
            bills={bills} onMarkPaid={handleMarkPaid} openAddBill={openAddBill} />}
          {activeTab === 'bills' && <BillsView bills={filteredBills} search={search} setSearch={setSearch}
            filterCategory={filterCategory} setFilterCategory={setFilterCategory}
            filterStatus={filterStatus} setFilterStatus={setFilterStatus}
            getBillStatus={getBillStatus} getPaymentForBill={getPaymentForBill}
            onEdit={(b) => setModal({ type: 'bill', data: b })} onDelete={handleDeleteBill}
            onMarkPaid={handleMarkPaid} onUndoPayment={handleUndoPayment} openAddBill={openAddBill} />}
          {activeTab === 'history' && <HistoryView selectedHouse={selectedHouse} />}
        </div>
      </main>

      <style>{`
        @keyframes slide-in { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
        .animate-slide-in { animation: slide-in 0.3s ease-out; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: ${C.creamDark}; border-radius: 3px; }
        * { scrollbar-width: thin; scrollbar-color: ${C.creamDark} transparent; }
      `}</style>
    </div>
  );
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
function DashboardView({ dashboard, houses, selectedHouse, bills, onMarkPaid, openAddBill }) {
  if (!dashboard) return null;
  const houseBills = selectedHouse ? bills.filter(b => b.house_id === selectedHouse) : bills;
  const houseMonthly = houseBills.reduce((s, b) => s + monthlyEquivalent(b.amount, b.frequency), 0);
  const details = (dashboard.bills_detail || []).filter(b => !selectedHouse || b.house_id === selectedHouse);
  const overdue = details.filter(d => d.status === 'overdue');
  const dueSoon = details.filter(d => d.status === 'due_soon');
  const paid = details.filter(d => d.status === 'paid');
  const upcoming = details.filter(d => d.status === 'upcoming');

  const stats = [
    { label: 'Spese Mensili', value: fmt(houseMonthly), icon: '💰', color: C.navy, bg: `${C.navy}15` },
    { label: 'Da Pagare', value: details.length - paid.length, icon: '📬', color: C.amber, bg: `${C.amber}20` },
    { label: 'In Ritardo', value: overdue.length, icon: '⚠️', color: C.red, bg: `${C.red}15` },
    { label: 'Pagati', value: paid.length, icon: '✅', color: C.green, bg: `${C.green}15` },
  ];

  // Empty dashboard
  if (bills.length === 0) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s, i) => (
            <div key={i} className="rounded-2xl p-5" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg mb-3" style={{ background: s.bg }}>{s.icon}</div>
              <div className="text-2xl font-bold" style={{ color: s.color, fontFamily: 'Playfair Display, serif' }}>{s.value}</div>
              <div className="text-xs mt-1 opacity-50 font-medium">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="text-center py-12 rounded-2xl" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <div className="text-5xl mb-4">📋</div>
          <h3 className="text-xl font-bold mb-2" style={{ fontFamily: 'Playfair Display, serif' }}>Nessun abbonamento ancora</h3>
          <p className="text-sm opacity-50 mb-6 max-w-sm mx-auto">Aggiungi il tuo primo abbonamento o bolletta per iniziare a tracciare le tue spese domestiche.</p>
          <button onClick={openAddBill}
            className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 shadow-md"
            style={{ background: C.amber }}>
            + Aggiungi il primo abbonamento
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <div key={i} className="rounded-2xl p-5 transition-all hover:shadow-md" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg mb-3" style={{ background: s.bg }}>{s.icon}</div>
            <div className="text-2xl font-bold" style={{ color: s.color, fontFamily: 'Playfair Display, serif' }}>{s.value}</div>
            <div className="text-xs mt-1 opacity-50 font-medium">{s.label}</div>
          </div>
        ))}
      </div>

      {overdue.length > 0 && (
        <StatusSection icon="🔴" title="Pagamenti in ritardo" color={C.red} count={overdue.length}>
          {overdue.map(b => <BillRow key={b.id} bill={b} status="overdue" onMarkPaid={onMarkPaid} />)}
        </StatusSection>
      )}
      {dueSoon.length > 0 && (
        <StatusSection icon="🟡" title="Scadenza nei prossimi 7 giorni" color={C.amber} count={dueSoon.length}>
          {dueSoon.map(b => <BillRow key={b.id} bill={b} status="due_soon" onMarkPaid={onMarkPaid} />)}
        </StatusSection>
      )}
      {upcoming.length > 0 && (
        <StatusSection icon="📅" title="In arrivo questo mese" color={C.navy} count={upcoming.length} subtle>
          {upcoming.map(b => <BillRow key={b.id} bill={b} status="upcoming" onMarkPaid={onMarkPaid} />)}
        </StatusSection>
      )}
      {paid.length > 0 && (
        <StatusSection icon="✅" title="Pagati questo mese" color={C.green} count={paid.length}>
          {paid.map(b => <BillRow key={b.id} bill={b} status="paid" />)}
        </StatusSection>
      )}

      {!selectedHouse && houses.length > 1 && (
        <div className="rounded-2xl overflow-hidden" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <div className="px-5 py-4"><h3 className="font-bold" style={{ fontFamily: 'Playfair Display, serif' }}>Riepilogo per Casa</h3></div>
          <div className="divide-y" style={{ borderColor: '#f5f5f5' }}>
            {houses.map(h => {
              const hb = bills.filter(b => b.house_id === h.id);
              const total = hb.reduce((s, b) => s + monthlyEquivalent(b.amount, b.frequency), 0);
              return (
                <div key={h.id} className="px-5 py-4 flex items-center gap-4">
                  <span className="text-2xl">{h.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-sm">{h.name}</div>
                    <div className="text-xs opacity-50">{hb.length} abbonamenti attivi</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold" style={{ fontFamily: 'Playfair Display, serif' }}>{fmt(total)}</div>
                    <div className="text-xs opacity-50">al mese</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function StatusSection({ icon, title, color, count, children, subtle }) {
  return (
    <div className="rounded-2xl overflow-hidden"
         style={subtle ? { background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' } : { background: `${color}08`, border: `1px solid ${color}20` }}>
      <div className="px-5 py-3 flex items-center gap-2" style={{ borderBottom: `1px solid ${color}15` }}>
        <span>{icon}</span>
        <span className="font-semibold text-sm" style={{ color }}>{title}</span>
        <span className="ml-auto text-xs font-bold px-2 py-0.5 rounded-full text-white" style={{ background: color }}>{count}</span>
      </div>
      <div className="divide-y" style={{ borderColor: `${color}10` }}>{children}</div>
    </div>
  );
}

function BillRow({ bill, status, onMarkPaid }) {
  const dotColor = status === 'paid' ? C.green : status === 'overdue' ? C.red : status === 'due_soon' ? C.amber : C.navy + '40';
  return (
    <div className="px-5 py-3.5 flex items-center gap-3 hover:bg-black/[0.02] transition-colors">
      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: dotColor }} />
      <span className="text-lg flex-shrink-0">{CATEGORY_ICONS[bill.category] || '📋'}</span>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-sm truncate">{bill.name}</div>
        <div className="text-xs opacity-50">{bill.house_name} · {bill.category} · {FREQ_LABELS[bill.frequency]}</div>
      </div>
      <div className="text-right flex-shrink-0">
        <div className="font-bold text-sm">{fmt(bill.amount)}</div>
        <div className="text-xs opacity-50">scad. {bill.due_day}/{pad(today().getMonth() + 1)}</div>
      </div>
      {status !== 'paid' && onMarkPaid && (
        <button onClick={() => onMarkPaid(bill)} className="ml-2 px-3 py-1.5 rounded-lg text-xs font-semibold text-white transition-all hover:opacity-90 flex-shrink-0" style={{ background: C.green }}>Paga ✓</button>
      )}
      {status === 'paid' && (
        <span className="ml-2 px-3 py-1.5 rounded-lg text-xs font-semibold flex-shrink-0" style={{ background: `${C.green}15`, color: C.green }}>Pagato ✓</span>
      )}
    </div>
  );
}

// ─── Bills View ──────────────────────────────────────────────────────────────
function BillsView({ bills, search, setSearch, filterCategory, setFilterCategory, filterStatus, setFilterStatus,
  getBillStatus, getPaymentForBill, onEdit, onDelete, onMarkPaid, onUndoPayment, openAddBill }) {

  if (bills.length === 0 && !search && !filterCategory && !filterStatus) {
    return (
      <div className="text-center py-16 rounded-2xl" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
        <div className="text-5xl mb-4">📋</div>
        <h3 className="text-xl font-bold mb-2" style={{ fontFamily: 'Playfair Display, serif' }}>Nessun abbonamento</h3>
        <p className="text-sm opacity-50 mb-6 max-w-sm mx-auto">Aggiungi Netflix, bollette, affitto o qualsiasi spesa ricorrente.</p>
        <button onClick={openAddBill}
          className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 shadow-md"
          style={{ background: C.amber }}>
          + Aggiungi abbonamento
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 opacity-40">🔍</span>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Cerca abbonamento..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border-none outline-none"
              style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }} />
          </div>
        </div>
        <select value={filterCategory} onChange={e => setFilterCategory(e.target.value)}
          className="px-4 py-2.5 rounded-xl text-sm border-none outline-none cursor-pointer"
          style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <option value="">Tutte le categorie</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_ICONS[c]} {c}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="px-4 py-2.5 rounded-xl text-sm border-none outline-none cursor-pointer"
          style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <option value="">Tutti gli stati</option>
          <option value="paid">✅ Pagati</option>
          <option value="unpaid">📬 Da pagare</option>
          <option value="overdue">⚠️ In ritardo</option>
        </select>
      </div>

      {bills.length === 0 ? (
        <div className="text-center py-16 rounded-2xl" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <div className="text-4xl mb-3">🔍</div>
          <div className="font-semibold">Nessun risultato</div>
          <div className="text-sm opacity-50 mt-1">Prova a modificare i filtri di ricerca</div>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <div className="hidden lg:grid grid-cols-12 gap-4 px-5 py-3 text-xs font-semibold uppercase tracking-wider opacity-40" style={{ borderBottom: '1px solid #f0f0f0' }}>
            <div className="col-span-4">Abbonamento</div>
            <div className="col-span-2">Categoria</div>
            <div className="col-span-1">Importo</div>
            <div className="col-span-1">Frequenza</div>
            <div className="col-span-1">Scadenza</div>
            <div className="col-span-1">Stato</div>
            <div className="col-span-2 text-right">Azioni</div>
          </div>
          <div className="divide-y" style={{ borderColor: '#f8f8f8' }}>
            {bills.map(bill => {
              const status = getBillStatus(bill.id);
              const payment = getPaymentForBill(bill.id);
              const dotColor = status === 'paid' ? C.green : status === 'overdue' ? C.red : status === 'due_soon' ? C.amber : '#ccc';
              const statusLabel = status === 'paid' ? 'Pagato' : status === 'overdue' ? 'In ritardo' : status === 'due_soon' ? 'In scadenza' : 'Da pagare';
              return (
                <div key={bill.id} className="px-5 py-4 hover:bg-black/[0.015] transition-colors">
                  {/* Desktop */}
                  <div className="hidden lg:grid grid-cols-12 gap-4 items-center">
                    <div className="col-span-4 flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: `${C.navy}08` }}>{CATEGORY_ICONS[bill.category] || '📋'}</div>
                      <div>
                        <div className="font-semibold text-sm">{bill.name}</div>
                        <div className="text-xs opacity-50">{bill.house_name} {bill.auto_renewal ? '· 🔄 Auto' : ''}</div>
                      </div>
                    </div>
                    <div className="col-span-2 text-sm">{bill.category}</div>
                    <div className="col-span-1 font-bold text-sm" style={{ fontFamily: 'Playfair Display, serif' }}>{fmt(bill.amount)}</div>
                    <div className="col-span-1 text-sm">{FREQ_LABELS[bill.frequency]}</div>
                    <div className="col-span-1 text-sm">Giorno {bill.due_day}</div>
                    <div className="col-span-1">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium" style={{ background: `${dotColor}15`, color: dotColor }}>
                        <span className="w-1.5 h-1.5 rounded-full" style={{ background: dotColor }} />{statusLabel}
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-2">
                      {status !== 'paid' ? (
                        <button onClick={() => onMarkPaid(bill)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white hover:opacity-90 transition-all" style={{ background: C.green }}>Paga</button>
                      ) : payment && (
                        <button onClick={() => onUndoPayment(payment.id, bill.name)} className="px-3 py-1.5 rounded-lg text-xs font-semibold hover:opacity-90 transition-all" style={{ background: `${C.green}15`, color: C.green }}>Annulla</button>
                      )}
                      <button onClick={() => onEdit(bill)} className="p-1.5 rounded-lg hover:bg-black/5 transition-all text-sm">✏️</button>
                      <button onClick={() => onDelete(bill.id, bill.name)} className="p-1.5 rounded-lg hover:bg-red-50 transition-all text-sm">🗑️</button>
                    </div>
                  </div>
                  {/* Mobile */}
                  <div className="lg:hidden">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0" style={{ background: `${C.navy}08` }}>{CATEGORY_ICONS[bill.category] || '📋'}</div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <div className="font-semibold text-sm truncate">{bill.name}</div>
                          <div className="font-bold text-sm ml-2" style={{ fontFamily: 'Playfair Display, serif' }}>{fmt(bill.amount)}</div>
                        </div>
                        <div className="text-xs opacity-50 mt-0.5">{bill.house_name} · {bill.category} · {FREQ_LABELS[bill.frequency]} · Giorno {bill.due_day}</div>
                        <div className="flex items-center gap-2 mt-2.5">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: `${dotColor}15`, color: dotColor }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: dotColor }} />{statusLabel}
                          </span>
                          <div className="flex-1" />
                          {status !== 'paid' ? (
                            <button onClick={() => onMarkPaid(bill)} className="px-3 py-1 rounded-lg text-xs font-semibold text-white" style={{ background: C.green }}>Paga ✓</button>
                          ) : payment && (
                            <button onClick={() => onUndoPayment(payment.id, bill.name)} className="px-3 py-1 rounded-lg text-xs font-semibold" style={{ background: `${C.green}15`, color: C.green }}>Annulla</button>
                          )}
                          <button onClick={() => onEdit(bill)} className="p-1 text-sm">✏️</button>
                          <button onClick={() => onDelete(bill.id, bill.name)} className="p-1 text-sm">🗑️</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {bills.length > 0 && (
        <div className="flex items-center justify-between px-5 py-3 rounded-xl text-sm" style={{ background: `${C.navy}08` }}>
          <span className="opacity-60">{bills.length} abbonamenti</span>
          <span className="font-bold" style={{ fontFamily: 'Playfair Display, serif' }}>
            Totale mensile: {fmt(bills.reduce((s, b) => s + monthlyEquivalent(b.amount, b.frequency), 0))}
          </span>
        </div>
      )}
    </div>
  );
}

// ─── History View ────────────────────────────────────────────────────────────
function HistoryView({ selectedHouse }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [monthOffset, setMonthOffset] = useState(0);
  const targetDate = new Date();
  targetDate.setMonth(targetDate.getMonth() - monthOffset);
  const month = targetDate.getMonth() + 1;
  const year = targetDate.getFullYear();
  const monthNames = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];

  useEffect(() => {
    setLoading(true);
    api(`/payments?month=${month}&year=${year}`).then(setHistory).catch(() => {}).finally(() => setLoading(false));
  }, [month, year]);

  const total = history.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={() => setMonthOffset(o => o + 1)}
          className="px-4 py-2 rounded-xl text-sm font-medium transition-all hover:bg-black/5"
          style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>← Precedente</button>
        <div className="text-center">
          <div className="font-bold text-lg" style={{ fontFamily: 'Playfair Display, serif' }}>{monthNames[month - 1]} {year}</div>
          <div className="text-xs opacity-50">{history.length} pagamenti · {fmt(total)}</div>
        </div>
        <button onClick={() => setMonthOffset(o => Math.max(0, o - 1))} disabled={monthOffset === 0}
          className="px-4 py-2 rounded-xl text-sm font-medium transition-all hover:bg-black/5 disabled:opacity-30"
          style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>Successivo →</button>
      </div>
      {loading ? (
        <div className="text-center py-12 opacity-50">Caricamento...</div>
      ) : history.length === 0 ? (
        <div className="text-center py-16 rounded-2xl" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <div className="text-4xl mb-3">📭</div>
          <div className="font-semibold">Nessun pagamento registrato</div>
          <div className="text-sm opacity-50 mt-1">Per {monthNames[month - 1]} {year}</div>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ background: 'white', boxShadow: '0 1px 3px rgba(26,39,68,0.08)' }}>
          <div className="divide-y" style={{ borderColor: '#f8f8f8' }}>
            {history.map(p => (
              <div key={p.id} className="px-5 py-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: `${C.green}10` }}>{CATEGORY_ICONS[p.category] || '✓'}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{p.bill_name}</div>
                  <div className="text-xs opacity-50">{p.house_name} · {p.category} · Pagato il {new Date(p.paid_date).toLocaleDateString('it-IT')}</div>
                </div>
                <div className="font-bold text-sm" style={{ color: C.green, fontFamily: 'Playfair Display, serif' }}>{fmt(p.amount)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Modal ───────────────────────────────────────────────────────────────────
function Modal({ modal, setModal, houses, onSaveBill, onSaveHouse }) {
  const isBill = modal.type === 'bill';
  const isEdit = !!modal.data?.id;
  const inputStyle = { background: C.cream, border: `1px solid ${C.creamDark}` };

  const [form, setForm] = useState(
    isBill
      ? {
          house_id: modal.data?.house_id || houses[0]?.id || '',
          name: modal.data?.name || '',
          category: modal.data?.category || 'Altro',
          amount: modal.data?.amount || '',
          frequency: modal.data?.frequency || 'mensile',
          due_day: modal.data?.due_day || 1,
          auto_renewal: modal.data?.auto_renewal ?? 1,
          notes: modal.data?.notes || '',
        }
      : {
          name: modal.data?.name || '',
          address: modal.data?.address || '',
          icon: modal.data?.icon || '🏠',
        }
  );

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = () => {
    if (isBill) {
      if (!form.name.trim()) return;
      if (!form.amount || parseFloat(form.amount) <= 0) return;
      if (!form.house_id) return;
      onSaveBill({ ...form, amount: parseFloat(form.amount), due_day: parseInt(form.due_day), id: modal.data?.id });
    } else {
      if (!form.name.trim()) return;
      onSaveHouse({ ...form, id: modal.data?.id });
    }
  };

  // Don't render bill modal if no houses
  if (isBill && houses.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(26,39,68,0.5)' }}
           onClick={() => setModal(null)}>
        <div className="rounded-2xl shadow-2xl p-8 max-w-sm w-full text-center" style={{ background: C.creamLight }} onClick={e => e.stopPropagation()}>
          <div className="text-4xl mb-4">🏠</div>
          <h3 className="text-lg font-bold mb-2" style={{ fontFamily: 'Playfair Display, serif' }}>Prima aggiungi una casa</h3>
          <p className="text-sm opacity-60 mb-6">Per aggiungere un abbonamento devi prima creare almeno una casa.</p>
          <button onClick={() => setModal({ type: 'house', data: null })}
            className="px-6 py-3 rounded-xl text-sm font-bold text-white transition-all hover:opacity-90 shadow-md"
            style={{ background: C.navy }}>
            + Aggiungi Casa
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(26,39,68,0.5)' }}
         onClick={(e) => { if (e.target === e.currentTarget) setModal(null); }}>
      <div className="rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" style={{ background: C.creamLight }}
           onClick={e => e.stopPropagation()}>
        <div className="px-6 py-5 flex items-center justify-between" style={{ borderBottom: `1px solid ${C.creamDark}` }}>
          <h3 className="text-lg font-bold" style={{ fontFamily: 'Playfair Display, serif' }}>
            {isEdit ? 'Modifica' : 'Nuovo'} {isBill ? 'Abbonamento' : 'Casa'}
          </h3>
          <button onClick={() => setModal(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 transition-all">✕</button>
        </div>
        <div className="px-6 py-5 space-y-4">
          {isBill ? (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Casa *</label>
                <select value={form.house_id} onChange={e => set('house_id', parseInt(e.target.value))}
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle}>
                  {houses.map(h => <option key={h.id} value={h.id}>{h.icon} {h.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Nome *</label>
                <input type="text" value={form.name} onChange={e => set('name', e.target.value)}
                  placeholder="es. Netflix, Enel Luce, Affitto..."
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Categoria</label>
                  <select value={form.category} onChange={e => set('category', e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle}>
                    {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_ICONS[c]} {c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Importo (€) *</label>
                  <input type="number" step="0.01" min="0" value={form.amount} onChange={e => set('amount', e.target.value)}
                    placeholder="0.00" className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Frequenza</label>
                  <select value={form.frequency} onChange={e => set('frequency', e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle}>
                    {FREQUENCIES.map(f => <option key={f} value={f}>{FREQ_LABELS[f]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Giorno scadenza</label>
                  <input type="number" min="1" max="31" value={form.due_day} onChange={e => set('due_day', e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={() => set('auto_renewal', form.auto_renewal ? 0 : 1)}
                  className="w-11 h-6 rounded-full transition-all relative" style={{ background: form.auto_renewal ? C.green : C.creamDark }}>
                  <div className="w-5 h-5 rounded-full bg-white shadow absolute top-0.5 transition-all" style={{ left: form.auto_renewal ? 22 : 2 }} />
                </button>
                <span className="text-sm">Rinnovo automatico</span>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Note</label>
                <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={2} placeholder="Note opzionali..."
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none resize-none" style={inputStyle} />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Icona</label>
                <div className="flex gap-2 flex-wrap">
                  {HOUSE_ICONS.map(icon => (
                    <button key={icon} onClick={() => set('icon', icon)}
                      className={`w-10 h-10 rounded-xl text-xl flex items-center justify-center transition-all ${form.icon === icon ? 'ring-2 shadow-md' : 'hover:bg-black/5'}`}
                      style={form.icon === icon ? { background: `${C.amber}20`, ringColor: C.amber } : { background: 'white' }}>{icon}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Nome *</label>
                <input type="text" value={form.name} onChange={e => set('name', e.target.value)}
                  placeholder="es. Casa Milano, Appartamento Roma..."
                  className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 uppercase tracking-wider opacity-50">Indirizzo</label>
                <input type="text" value={form.address} onChange={e => set('address', e.target.value)}
                  placeholder="Via..." className="w-full px-4 py-2.5 rounded-xl text-sm outline-none" style={inputStyle} />
              </div>
            </>
          )}
        </div>
        <div className="px-6 py-4 flex justify-end gap-3" style={{ borderTop: `1px solid ${C.creamDark}` }}>
          <button onClick={() => setModal(null)} className="px-5 py-2.5 rounded-xl text-sm font-medium transition-all hover:bg-black/5" style={{ background: C.creamDark }}>Annulla</button>
          <button onClick={handleSave}
            className="px-6 py-2.5 rounded-xl text-sm font-semibold text-white transition-all hover:opacity-90 shadow-md" style={{ background: C.navy }}>
            {isEdit ? 'Salva Modifiche' : isBill ? 'Aggiungi Abbonamento' : 'Aggiungi Casa'}
          </button>
        </div>
      </div>
    </div>
  );
}
