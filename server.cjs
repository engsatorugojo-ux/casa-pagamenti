const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_EXPIRY = '7d';

// --- Database Setup ---
const db = new Database(path.join(__dirname, 'casa_pagamenti.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    name TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS houses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    address TEXT DEFAULT '',
    icon TEXT DEFAULT '🏠',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS bills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    house_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Altro',
    amount REAL NOT NULL DEFAULT 0,
    frequency TEXT NOT NULL DEFAULT 'mensile',
    due_day INTEGER NOT NULL DEFAULT 1,
    auto_renewal INTEGER NOT NULL DEFAULT 1,
    notes TEXT DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (house_id) REFERENCES houses(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    bill_id INTEGER NOT NULL,
    paid_date TEXT NOT NULL,
    period_month INTEGER NOT NULL,
    period_year INTEGER NOT NULL,
    amount REAL NOT NULL,
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
  );
`);

// Ensure user_id column exists on houses (migration for existing DBs)
try { db.exec('ALTER TABLE houses ADD COLUMN user_id INTEGER NOT NULL DEFAULT 0'); } catch(e) {}

// --- Auth Helpers ---
function hashPassword(pw) { return bcrypt.hashSync(pw, 10); }
function checkPassword(pw, hash) { return bcrypt.compareSync(pw, hash); }
function makeToken(user) { return jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: TOKEN_EXPIRY }); }

function auth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return res.status(401).json({ error: 'Token mancante' });
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET);
    req.user = decoded;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Token non valido o scaduto' });
  }
}

// Ensure a house belongs to the authenticated user
function ownsHouse(houseId, userId) {
  const h = db.prepare('SELECT id FROM houses WHERE id=? AND user_id=?').get(houseId, userId);
  return !!h;
}

// --- Auth Routes ---
app.post('/api/auth/register', (req, res) => {
  const { email, password, name } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email e password sono obbligatorie' });
  if (password.length < 6) return res.status(400).json({ error: 'La password deve avere almeno 6 caratteri' });
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return res.status(400).json({ error: 'Email non valida' });

  const existing = db.prepare('SELECT id FROM users WHERE email=?').get(email);
  if (existing) return res.status(409).json({ error: 'Email già registrata' });

  const hash = hashPassword(password);
  const result = db.prepare('INSERT INTO users (email, password_hash, name) VALUES (?,?,?)').run(email, hash, name || '');
  const user = { id: result.lastInsertRowid, email, name: name || '' };

  // Seed sample data for new user
  seedUserData(user.id);

  const token = makeToken(user);
  res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email e password sono obbligatorie' });

  const user = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  if (!user) return res.status(401).json({ error: 'Credenziali non valide' });
  if (!checkPassword(password, user.password_hash)) return res.status(401).json({ error: 'Credenziali non valide' });

  const token = makeToken(user);
  res.json({ token, user: { id: user.id, email: user.email, name: user.name } });
});

app.get('/api/auth/me', auth, (req, res) => {
  const user = db.prepare('SELECT id, email, name, created_at FROM users WHERE id=?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Utente non trovato' });
  res.json(user);
});

// --- Seed sample data for a new user ---
function seedUserData(userId) {
  const insertHouse = db.prepare('INSERT INTO houses (user_id, name, address, icon) VALUES (?,?,?,?)');
  const insertBill = db.prepare('INSERT INTO bills (house_id, name, category, amount, frequency, due_day, auto_renewal, notes) VALUES (?,?,?,?,?,?,?,?)');
  const insertPayment = db.prepare('INSERT INTO payments (bill_id, paid_date, period_month, period_year, amount) VALUES (?,?,?,?,?)');

  const h1 = insertHouse.run(userId, 'Casa Milano', 'Via Montenapoleone 12, Milano', '🏡').lastInsertRowid;
  const h2 = insertHouse.run(userId, 'Appartamento Roma', 'Via del Corso 88, Roma', '🏢').lastInsertRowid;

  const now = new Date();
  const cm = now.getMonth() + 1;
  const cy = now.getFullYear();
  const pm = cm === 1 ? 12 : cm - 1;
  const py = cm === 1 ? cy - 1 : cy;

  const b1 = insertBill.run(h1, 'Netflix', 'Streaming', 15.99, 'mensile', 15, 1, 'Piano Premium 4K').lastInsertRowid;
  const b2 = insertBill.run(h1, 'Enel Luce', 'Utenze', 85.00, 'bimestrale', 5, 1, 'Contratto mercato libero').lastInsertRowid;
  const b3 = insertBill.run(h1, 'Italgas', 'Utenze', 62.50, 'bimestrale', 10, 1, 'Riscaldamento + cucina').lastInsertRowid;
  const b4 = insertBill.run(h1, 'Fastweb', 'Internet', 29.95, 'mensile', 1, 1, 'Fibra 1Gbps').lastInsertRowid;
  const b5 = insertBill.run(h1, 'Condominio', 'Affitto', 180.00, 'mensile', 1, 0, 'Spese condominiali ordinarie').lastInsertRowid;
  const b6 = insertBill.run(h1, 'Assicurazione Casa', 'Assicurazione', 420.00, 'annuale', 20, 1, 'Polizza Generali incendio+furto').lastInsertRowid;
  const b7 = insertBill.run(h1, 'Spotify Family', 'Streaming', 17.99, 'mensile', 22, 1, 'Piano famiglia 6 account').lastInsertRowid;
  const b8 = insertBill.run(h1, 'TARI', 'Utenze', 95.00, 'trimestrale', 28, 0, 'Tassa rifiuti comunale').lastInsertRowid;

  const b9 = insertBill.run(h2, 'Disney+', 'Streaming', 8.99, 'mensile', 12, 1, 'Piano Standard con pubblicità').lastInsertRowid;
  const b10 = insertBill.run(h2, 'Acea Luce', 'Utenze', 72.00, 'bimestrale', 8, 1, 'Tariffa residenti Roma').lastInsertRowid;
  const b11 = insertBill.run(h2, 'Eni Gas', 'Utenze', 55.00, 'bimestrale', 15, 1, '').lastInsertRowid;
  const b12 = insertBill.run(h2, 'TIM Fibra', 'Internet', 24.90, 'mensile', 3, 1, 'TIM Super Fibra').lastInsertRowid;
  const b13 = insertBill.run(h2, 'Affitto', 'Affitto', 950.00, 'mensile', 1, 0, 'Canone mensile locazione').lastInsertRowid;
  const b14 = insertBill.run(h2, 'UnipolSai', 'Assicurazione', 380.00, 'annuale', 15, 1, 'RC + furto appartamento').lastInsertRowid;
  const b15 = insertBill.run(h2, 'Amazon Prime', 'Streaming', 49.90, 'annuale', 5, 1, 'Include Prime Video').lastInsertRowid;
  const b16 = insertBill.run(h2, 'Acqua ACEA', 'Utenze', 45.00, 'trimestrale', 18, 0, 'Servizio idrico integrato').lastInsertRowid;

  const allBills = [b1,b2,b3,b4,b5,b6,b7,b8,b9,b10,b11,b12,b13,b14,b15,b16];
  const amounts = [15.99,85,62.5,29.95,180,420,17.99,95,8.99,72,55,24.9,950,380,49.9,45];
  const days = [15,5,10,1,1,20,22,28,12,8,15,3,1,15,5,18];
  for (let i = 0; i < allBills.length; i++) {
    if (i % 3 !== 2) {
      insertPayment.run(allBills[i], `${py}-${String(pm).padStart(2,'0')}-${String(Math.min(28, days[i])).padStart(2,'0')}`, pm, py, amounts[i]);
    }
  }
  for (let i = 0; i < 5; i++) {
    insertPayment.run(allBills[i], `${cy}-${String(cm).padStart(2,'0')}-${String(Math.min(28, days[i])).padStart(2,'0')}`, cm, cy, amounts[i]);
  }
}

// --- Protected API Routes (all require auth) ---

// Houses — scoped to user
app.get('/api/houses', auth, (req, res) => {
  const houses = db.prepare(`
    SELECT h.*, COUNT(b.id) as bill_count,
    COALESCE(SUM(CASE WHEN b.active = 1 THEN
      CASE b.frequency
        WHEN 'mensile' THEN b.amount
        WHEN 'bimestrale' THEN b.amount / 2
        WHEN 'trimestrale' THEN b.amount / 3
        WHEN 'annuale' THEN b.amount / 12
        ELSE b.amount
      END
    ELSE 0 END), 0) as monthly_total
    FROM houses h LEFT JOIN bills b ON b.house_id = h.id
    WHERE h.user_id = ?
    GROUP BY h.id ORDER BY h.created_at
  `).all(req.user.id);
  res.json(houses);
});

app.post('/api/houses', auth, (req, res) => {
  const { name, address, icon } = req.body;
  const result = db.prepare('INSERT INTO houses (user_id, name, address, icon) VALUES (?,?,?,?)').run(req.user.id, name, address || '', icon || '🏠');
  res.json({ id: result.lastInsertRowid, name, address: address || '', icon: icon || '🏠' });
});

app.put('/api/houses/:id', auth, (req, res) => {
  if (!ownsHouse(req.params.id, req.user.id)) return res.status(403).json({ error: 'Accesso negato' });
  const { name, address, icon } = req.body;
  db.prepare('UPDATE houses SET name=?, address=?, icon=? WHERE id=?').run(name, address || '', icon || '🏠', req.params.id);
  res.json({ ok: true });
});

app.delete('/api/houses/:id', auth, (req, res) => {
  if (!ownsHouse(req.params.id, req.user.id)) return res.status(403).json({ error: 'Accesso negato' });
  db.prepare('DELETE FROM houses WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// Bills — scoped via house ownership
app.get('/api/bills', auth, (req, res) => {
  const { house_id } = req.query;
  let query = `
    SELECT b.*, h.name as house_name, h.icon as house_icon
    FROM bills b JOIN houses h ON h.id = b.house_id
    WHERE b.active = 1 AND h.user_id = ?
  `;
  const params = [req.user.id];
  if (house_id) { query += ' AND b.house_id = ?'; params.push(house_id); }
  query += ' ORDER BY b.due_day';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/bills', auth, (req, res) => {
  const { house_id, name, category, amount, frequency, due_day, auto_renewal, notes } = req.body;
  if (!ownsHouse(house_id, req.user.id)) return res.status(403).json({ error: 'Accesso negato' });
  const result = db.prepare(
    'INSERT INTO bills (house_id, name, category, amount, frequency, due_day, auto_renewal, notes) VALUES (?,?,?,?,?,?,?,?)'
  ).run(house_id, name, category || 'Altro', amount, frequency || 'mensile', due_day || 1, auto_renewal ? 1 : 0, notes || '');
  const bill = db.prepare('SELECT b.*, h.name as house_name, h.icon as house_icon FROM bills b JOIN houses h ON h.id=b.house_id WHERE b.id=?').get(result.lastInsertRowid);
  res.json(bill);
});

app.put('/api/bills/:id', auth, (req, res) => {
  const { name, category, amount, frequency, due_day, auto_renewal, notes, house_id } = req.body;
  // verify ownership of both old and new house
  const bill = db.prepare('SELECT b.house_id FROM bills b JOIN houses h ON h.id=b.house_id WHERE b.id=? AND h.user_id=?').get(req.params.id, req.user.id);
  if (!bill) return res.status(403).json({ error: 'Accesso negato' });
  if (house_id && !ownsHouse(house_id, req.user.id)) return res.status(403).json({ error: 'Accesso negato' });
  db.prepare(
    'UPDATE bills SET name=?, category=?, amount=?, frequency=?, due_day=?, auto_renewal=?, notes=?, house_id=? WHERE id=?'
  ).run(name, category, amount, frequency, due_day, auto_renewal ? 1 : 0, notes || '', house_id, req.params.id);
  const updated = db.prepare('SELECT b.*, h.name as house_name, h.icon as house_icon FROM bills b JOIN houses h ON h.id=b.house_id WHERE b.id=?').get(req.params.id);
  res.json(updated);
});

app.delete('/api/bills/:id', auth, (req, res) => {
  const bill = db.prepare('SELECT b.id FROM bills b JOIN houses h ON h.id=b.house_id WHERE b.id=? AND h.user_id=?').get(req.params.id, req.user.id);
  if (!bill) return res.status(403).json({ error: 'Accesso negato' });
  db.prepare('UPDATE bills SET active=0 WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// Payments
app.get('/api/payments', auth, (req, res) => {
  const { bill_id, month, year } = req.query;
  let query = `SELECT p.*, b.name as bill_name, b.category, h.name as house_name
    FROM payments p JOIN bills b ON b.id=p.bill_id JOIN houses h ON h.id=b.house_id
    WHERE h.user_id=?`;
  const params = [req.user.id];
  if (bill_id) { query += ' AND p.bill_id=?'; params.push(bill_id); }
  if (month && year) { query += ' AND p.period_month=? AND p.period_year=?'; params.push(month, year); }
  query += ' ORDER BY p.paid_date DESC';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/payments', auth, (req, res) => {
  const { bill_id, paid_date, period_month, period_year, amount, notes } = req.body;
  // verify ownership
  const bill = db.prepare('SELECT b.id FROM bills b JOIN houses h ON h.id=b.house_id WHERE b.id=? AND h.user_id=?').get(bill_id, req.user.id);
  if (!bill) return res.status(403).json({ error: 'Accesso negato' });
  const existing = db.prepare('SELECT id FROM payments WHERE bill_id=? AND period_month=? AND period_year=?').get(bill_id, period_month, period_year);
  if (existing) return res.status(409).json({ error: 'Già pagato per questo periodo' });
  const result = db.prepare(
    'INSERT INTO payments (bill_id, paid_date, period_month, period_year, amount, notes) VALUES (?,?,?,?,?,?)'
  ).run(bill_id, paid_date, period_month, period_year, amount, notes || '');
  res.json({ id: result.lastInsertRowid });
});

app.delete('/api/payments/:id', auth, (req, res) => {
  const payment = db.prepare('SELECT p.id FROM payments p JOIN bills b ON b.id=p.bill_id JOIN houses h ON h.id=b.house_id WHERE p.id=? AND h.user_id=?').get(req.params.id, req.user.id);
  if (!payment) return res.status(403).json({ error: 'Accesso negato' });
  db.prepare('DELETE FROM payments WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});

// Dashboard stats
app.get('/api/dashboard', auth, (req, res) => {
  const now = new Date();
  const cm = now.getMonth() + 1;
  const cy = now.getFullYear();
  const today = now.getDate();

  const monthlyTotal = db.prepare(`
    SELECT COALESCE(SUM(
      CASE frequency
        WHEN 'mensile' THEN amount
        WHEN 'bimestrale' THEN amount / 2
        WHEN 'trimestrale' THEN amount / 3
        WHEN 'annuale' THEN amount / 12
        ELSE amount
      END
    ), 0) as total FROM bills b JOIN houses h ON h.id=b.house_id WHERE b.active=1 AND h.user_id=?
  `).get(req.user.id).total;

  const bills = db.prepare(`
    SELECT b.*, h.name as house_name, h.icon as house_icon,
    (SELECT COUNT(*) FROM payments p WHERE p.bill_id=b.id AND p.period_month=? AND p.period_year=?) as is_paid
    FROM bills b JOIN houses h ON h.id=b.house_id
    WHERE b.active=1 AND h.user_id=? ORDER BY b.due_day
  `).all(cm, cy, req.user.id);

  const isDueThisMonth = (bill) => {
    const monthsSinceCreated = (cy - new Date(bill.created_at).getFullYear()) * 12 + (cm - (new Date(bill.created_at).getMonth() + 1));
    switch (bill.frequency) {
      case 'mensile': return true;
      case 'bimestrale': return monthsSinceCreated % 2 === 0;
      case 'trimestrale': return monthsSinceCreated % 3 === 0;
      case 'annuale': return monthsSinceCreated % 12 === 0;
      default: return true;
    }
  };

  const dueThisMonth = bills.filter(b => isDueThisMonth(b));
  const overdue = dueThisMonth.filter(b => b.due_day < today && !b.is_paid);
  const dueSoon = dueThisMonth.filter(b => b.due_day >= today && b.due_day <= today + 7 && !b.is_paid);
  const paid = dueThisMonth.filter(b => b.is_paid);

  res.json({
    monthly_total: Math.round(monthlyTotal * 100) / 100,
    due_this_month: dueThisMonth.length,
    overdue_count: overdue.length,
    due_soon_count: dueSoon.length,
    paid_count: paid.length,
    bills_detail: dueThisMonth.map(b => ({
      ...b,
      status: b.is_paid ? 'paid' : (b.due_day < today ? 'overdue' : (b.due_day <= today + 7 ? 'due_soon' : 'upcoming'))
    }))
  });
});

// Serve static in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(__dirname, 'dist', 'index.html')));
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, '0.0.0.0', () => console.log(`🏠 Casa Pagamenti API running on port ${PORT}`));
