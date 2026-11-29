require('dotenv').config();
const express = require('express');
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const path = require('node:path');
const { Pool } = require('pg');
const { contactInput, projectInput, serviceInput, safeText } = require('./validation');
const telegramBot = require('./telegram-bot');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined });
const scrypt = promisify(crypto.scrypt);
const PUBLIC_DIR = path.join(__dirname, 'public');
const buckets = new Map();
app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS || (isProduction ? 1 : 0)));
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '6mb' }));
app.use((req, _res, next) => {
  if (req.method === 'GET' && req.path === '/') {
    pool.query('INSERT INTO site_daily_views(day,views) VALUES(current_date,1) ON CONFLICT(day) DO UPDATE SET views=site_daily_views.views+1').catch(()=>{});
  }
  next();
});
app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: isProduction ? '1h' : 0 }));

const schema = [
  'CREATE TABLE IF NOT EXISTS admins (id SERIAL PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())',
  'CREATE TABLE IF NOT EXISTS admin_sessions (token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL)',
  'CREATE INDEX IF NOT EXISTS admin_sessions_expiry ON admin_sessions(expires_at)',
  'CREATE TABLE IF NOT EXISTS projects (id UUID PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT \'\', category TEXT NOT NULL DEFAULT \'other\', status TEXT NOT NULL DEFAULT \'published\' CHECK (status IN (\'draft\',\'published\')), image_data TEXT, image_type TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())',
  'CREATE TABLE IF NOT EXISTS inquiries (id UUID PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL DEFAULT \'new\' CHECK (status IN (\'new\',\'viewed\',\'completed\')), telegram_status TEXT NOT NULL DEFAULT \'pending\' CHECK (telegram_status IN (\'pending\',\'sent\',\'failed\')), telegram_error TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())',
  'CREATE INDEX IF NOT EXISTS inquiries_created ON inquiries(created_at DESC)',
  'CREATE TABLE IF NOT EXISTS services (id UUID PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT \'\', sort_order INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now())',
  'CREATE TABLE IF NOT EXISTS site_content (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())',
  'CREATE TABLE IF NOT EXISTS site_daily_views (day DATE PRIMARY KEY, views INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS telegram_bot_state (chat_id TEXT PRIMARY KEY, state JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())',
  'CREATE TABLE IF NOT EXISTS telegram_bot_updates (update_id BIGINT PRIMARY KEY, body JSONB NOT NULL, received_at TIMESTAMPTZ NOT NULL DEFAULT now(), processed_at TIMESTAMPTZ)'
].join(';');

async function initDatabase() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  await pool.query(schema);
}
function hashToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
function constantTimeEqual(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length === right.length && left.length > 0 && crypto.timingSafeEqual(left, right);
}
async function passwordHash(password, salt) {
  return (await scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 })).toString('hex');
}
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.until < now) { buckets.set(key, { count: 1, until: now + windowMs }); return false; }
  current.count += 1;
  return current.count > max;
}
function limited(namespace, max, windowMs) {
  return (req, res, next) => rateLimit(namespace + ':' + req.ip, max, windowMs) ? res.status(429).json({ message: 'Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring.' }) : next();
}
function sameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (!origin) return res.status(403).json({ message: 'Origin talab qilinadi.' });
  try {
    if (new URL(origin).host !== req.get('host')) throw new Error('origin');
  } catch (_) { return res.status(403).json({ message: 'So‘rov manbasi ruxsat etilmagan.' }); }
  next();
}
async function requireAdmin(req, res, next) {
  try {
    const token = req.cookies?.archvision_sid || parseCookies(req.headers.cookie || '').archvision_sid;
    if (!token) return res.status(401).json({ message: 'Tizimga kiring.' });
    const result = await pool.query('SELECT a.id, a.username, s.token_hash FROM admin_sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token_hash=$1 AND s.expires_at>now()', [hashToken(token)]);
    if (!result.rowCount) return res.status(401).json({ message: 'Sessiya tugagan. Qayta kiring.' });
    req.admin = result.rows[0];
    next();
  } catch (error) { next(error); }
}
function parseCookies(header) {
  return Object.fromEntries(header.split(';').map(part => part.trim().split('=').map(decodeURIComponent)).filter(pair => pair.length === 2));
}
function setSessionCookie(res, token) {
  res.cookie('archvision_sid', token, { httpOnly: true, secure: isProduction, sameSite: 'strict', path: '/', maxAge: 8 * 60 * 60 * 1000 });
}
function publicProject(row) {
  return { id: row.id, title: row.title, description: row.description, category: row.category, status: row.status, imageUrl: row.image_data ? '/api/projects/' + row.id + '/image' : null };
}
async function sendTelegram(inquiry) {
  if (!process.env.BOT_TOKEN || !process.env.CHAT_ID) throw new Error('Telegram is not configured on the server.');
  const text = 'ARCHVISION.7 — YANGI MUROJAAT\n\nIsm: ' + inquiry.name + '\nTelefon: ' + inquiry.phone + '\n\nXabar:\n' + inquiry.message;
  const response = await fetch('https://api.telegram.org/bot' + process.env.BOT_TOKEN + '/sendMessage', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: process.env.CHAT_ID, text }), signal: AbortSignal.timeout(10000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error('Telegram returned an unsuccessful response.');
}
async function deliverInquiry(id) {
  const r = await pool.query('SELECT id,name,phone,message,telegram_status FROM inquiries WHERE id=$1', [id]);
  if (!r.rowCount) throw new Error('Inquiry not found.');
  if (r.rows[0].telegram_status === 'sent') return true;
  try {
    await sendTelegram(r.rows[0]);
    await pool.query('UPDATE inquiries SET telegram_status=\'sent\', telegram_error=NULL WHERE id=$1', [id]);
    return true;
  } catch (error) {
    const safeError = String(error.message || 'Telegram delivery failed').slice(0, 250);
    await pool.query('UPDATE inquiries SET telegram_status=\'failed\', telegram_error=$2 WHERE id=$1', [id, safeError]);
    return false;
  }
}
telegramBot.setInquiryDelivery(deliverInquiry);

app.get('/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ ok: true }); }
  catch (_) { res.status(503).json({ ok: false }); }
});
app.post(telegramBot.webhookPath, (req,res) => telegramBot.receiveWebhook(pool,req,res));
app.get('/admin', (_req, res) => res.type('text/plain').send('Admin boshqaruvi Telegram botda. Botga /admin yuboring.'));

app.get('/api/projects', async (_req, res, next) => {
  try { const r = await pool.query("SELECT * FROM projects WHERE status='published' ORDER BY created_at DESC"); res.json(r.rows.map(publicProject)); } catch (e) { next(e); }
});
app.get('/api/projects/:id/image', async (req, res, next) => {
  try {
    const r = await pool.query('SELECT image_data,image_type FROM projects WHERE id=$1', [req.params.id]);
    if (!r.rowCount || !r.rows[0].image_data) return res.sendStatus(404);
    res.set('Content-Type', r.rows[0].image_type).set('Cache-Control', 'public, max-age=3600').send(Buffer.from(r.rows[0].image_data, 'base64'));
  } catch (e) { next(e); }
});
app.get('/api/services', async (_req, res, next) => { try { res.json((await pool.query('SELECT id,title,description FROM services ORDER BY sort_order,id')).rows); } catch (e) { next(e); } });
app.get('/api/content', async (_req, res, next) => { try { res.json(Object.fromEntries((await pool.query('SELECT key,value FROM site_content')).rows.map(x => [x.key,x.value]))); } catch (e) { next(e); } });
app.post('/api/contact', limited('contact', 8, 60 * 60 * 1000), async (req, res, next) => {
  const data = contactInput(req.body);
  if (!data) return res.status(400).json({ message: 'Ism, telefon va xabarni to‘g‘ri kiriting.' });
  try {
    const id = crypto.randomUUID();
    await pool.query('INSERT INTO inquiries(id,name,phone,message) VALUES($1,$2,$3,$4)', [id, data.name, data.phone, data.message]);
    const sent = await deliverInquiry(id);
    res.status(201).json({ success: true, telegramDelivered: sent, message: sent ? 'Xabaringiz yuborildi. Rahmat!' : 'Xabaringiz saqlandi, ammo Telegramga yetkazilmadi. Tez orada bog‘lanamiz.' });
  } catch (e) { next(e); }
});

app.post('/api/admin/setup', sameOrigin, limited('setup', 5, 60 * 60 * 1000), async (req, res, next) => {
  try {
    if (!process.env.ADMIN_SETUP_TOKEN || !constantTimeEqual(req.body?.token, process.env.ADMIN_SETUP_TOKEN)) return res.status(403).json({ message: 'Sozlash ruxsati noto‘g‘ri.' });
    if ((await pool.query('SELECT 1 FROM admins LIMIT 1')).rowCount) return res.status(409).json({ message: 'Admin allaqachon sozlangan.' });
    const username = safeText(req.body?.username, 40);
    const password = req.body?.password;
    if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username) || typeof password !== 'string' || password.length < 12 || password.length > 128) return res.status(400).json({ message: 'Login 3–40 belgi, parol esa kamida 12 belgi bo‘lsin.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = await passwordHash(password, salt);
    await pool.query('INSERT INTO admins(username,password_hash,password_salt) VALUES($1,$2,$3)', [username, hash, salt]);
    res.status(201).json({ message: 'Admin yaratildi. Endi tizimga kiring.' });
  } catch (e) { next(e); }
});
app.post('/api/admin/login', sameOrigin, limited('login', 8, 15 * 60 * 1000), async (req, res, next) => {
  try {
    const username = safeText(req.body?.username, 40);
    const password = req.body?.password;
    const r = await pool.query('SELECT * FROM admins WHERE username=$1', [username]);
    if (!r.rowCount || typeof password !== 'string' || password.length > 128) return res.status(401).json({ message: 'Login yoki parol xato.' });
    const expected = r.rows[0].password_hash;
    const actual = await passwordHash(password, r.rows[0].password_salt);
    if (!constantTimeEqual(actual, expected)) return res.status(401).json({ message: 'Login yoki parol xato.' });
    const token = crypto.randomBytes(32).toString('hex');
    await pool.query('INSERT INTO admin_sessions(token_hash,admin_id,expires_at) VALUES($1,$2,now()+interval \'8 hours\')', [hashToken(token), r.rows[0].id]);
    setSessionCookie(res, token);
    res.json({ username: r.rows[0].username });
  } catch (e) { next(e); }
});
app.post('/api/admin/logout', requireAdmin, sameOrigin, async (req, res, next) => {
  try { await pool.query('DELETE FROM admin_sessions WHERE token_hash=$1', [req.admin.token_hash]); res.clearCookie('archvision_sid', { httpOnly: true, secure: isProduction, sameSite: 'strict', path: '/' }); res.json({ ok: true }); } catch (e) { next(e); }
});
app.get('/api/admin/me', requireAdmin, (req, res) => res.json({ username: req.admin.username }));
app.get('/api/admin/dashboard', requireAdmin, async (_req, res, next) => {
  try {
    const [projects, inquiries, recent, views] = await Promise.all([
      pool.query('SELECT count(*)::int AS total FROM projects'), pool.query('SELECT count(*)::int AS total FROM inquiries'),
      pool.query('SELECT id,name,phone,message,status,telegram_status,telegram_error,created_at FROM inquiries ORDER BY created_at DESC LIMIT 8'),
      pool.query('SELECT COALESCE(sum(views),0)::int AS total FROM site_daily_views WHERE day>=current_date-interval \'29 days\'')
    ]);
    res.json({ projects: projects.rows[0].total, inquiries: inquiries.rows[0].total, recent: recent.rows, views30d: views.rows[0].total });
  } catch (e) { next(e); }
});
app.get('/api/admin/projects', requireAdmin, async (_req, res, next) => { try { res.json((await pool.query('SELECT * FROM projects ORDER BY created_at DESC')).rows.map(publicProject)); } catch (e) { next(e); } });
app.post('/api/admin/projects', requireAdmin, sameOrigin, async (req, res, next) => {
  try {
    const data = projectInput(req.body);
    if (!data) return res.status(400).json({ message: 'Loyiha ma’lumotlari noto‘g‘ri.' });
    const id = crypto.randomUUID();
    await pool.query('INSERT INTO projects(id,title,description,category,status,image_data,image_type) VALUES($1,$2,$3,$4,$5,$6,$7)', [id,data.title,data.description,data.category,data.status,data.imageData,data.imageType]);
    res.status(201).json({ id });
  } catch (e) { next(e); }
});
app.put('/api/admin/projects/:id', requireAdmin, sameOrigin, async (req, res, next) => {
  try {
    const data = projectInput(req.body);
    if (!data) return res.status(400).json({ message: 'Loyiha ma’lumotlari noto‘g‘ri.' });
    const r = await pool.query('UPDATE projects SET title=$2,description=$3,category=$4,status=$5,image_data=COALESCE($6,image_data),image_type=COALESCE($7,image_type),updated_at=now() WHERE id=$1', [req.params.id,data.title,data.description,data.category,data.status,data.imageData,data.imageType]);
    res.status(r.rowCount ? 200 : 404).json({ ok: Boolean(r.rowCount) });
  } catch (e) { next(e); }
});
app.delete('/api/admin/projects/:id', requireAdmin, sameOrigin, async (req, res, next) => { try { const r=await pool.query('DELETE FROM projects WHERE id=$1',[req.params.id]); res.sendStatus(r.rowCount ? 204 : 404); } catch(e){next(e);} });
app.get('/api/admin/inquiries', requireAdmin, async (_req, res, next) => { try { res.json((await pool.query('SELECT * FROM inquiries ORDER BY created_at DESC LIMIT 500')).rows); } catch(e){next(e);} });
app.patch('/api/admin/inquiries/:id', requireAdmin, sameOrigin, async (req, res, next) => {
  try {
    if (!['new','viewed','completed'].includes(req.body?.status)) return res.status(400).json({ message: 'Holat noto‘g‘ri.' });
    const r=await pool.query('UPDATE inquiries SET status=$2 WHERE id=$1',[req.params.id,req.body.status]); res.status(r.rowCount ? 200 : 404).json({ ok:Boolean(r.rowCount) });
  } catch(e){next(e);}
});
app.delete('/api/admin/inquiries/:id', requireAdmin, sameOrigin, async (req,res,next)=>{try{const r=await pool.query('DELETE FROM inquiries WHERE id=$1',[req.params.id]);res.sendStatus(r.rowCount?204:404);}catch(e){next(e);}});
app.post('/api/admin/inquiries/:id/retry', requireAdmin, sameOrigin, async (req,res,next)=>{try{const sent=await deliverInquiry(req.params.id);res.status(sent?200:502).json({telegramDelivered:sent,message:sent?'Telegramga yuborildi.':'Telegramga yuborilmadi.'});}catch(e){next(e);}});
app.get('/api/admin/services', requireAdmin, async (_req,res,next)=>{try{res.json((await pool.query('SELECT * FROM services ORDER BY sort_order,id')).rows);}catch(e){next(e);}});
app.post('/api/admin/services', requireAdmin, sameOrigin, async (req,res,next)=>{try{const d=serviceInput(req.body);if(!d)return res.status(400).json({message:'Xizmat ma’lumotlari noto‘g‘ri.'});const id=crypto.randomUUID();await pool.query('INSERT INTO services(id,title,description,sort_order) VALUES($1,$2,$3,$4)',[id,d.title,d.description,d.sortOrder]);res.status(201).json({id});}catch(e){next(e);}});
app.put('/api/admin/services/:id', requireAdmin, sameOrigin, async (req,res,next)=>{try{const d=serviceInput(req.body);if(!d)return res.status(400).json({message:'Xizmat ma’lumotlari noto‘g‘ri.'});const r=await pool.query('UPDATE services SET title=$2,description=$3,sort_order=$4 WHERE id=$1',[req.params.id,d.title,d.description,d.sortOrder]);res.status(r.rowCount?200:404).json({ok:Boolean(r.rowCount)});}catch(e){next(e);}});
app.delete('/api/admin/services/:id', requireAdmin, sameOrigin, async (req,res,next)=>{try{const r=await pool.query('DELETE FROM services WHERE id=$1',[req.params.id]);res.sendStatus(r.rowCount?204:404);}catch(e){next(e);}});
app.put('/api/admin/content', requireAdmin, sameOrigin, async (req,res,next)=>{
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) || Object.keys(req.body).length > 40) return res.status(400).json({message:'Kontent noto‘g‘ri.'});
    const allowedKeys = new Set(['heroDesc','introDesc','aboutDesc','contactDesc','contactPhone','contactEmail']);
    for (const [key,value] of Object.entries(req.body)) {
      if (!allowedKeys.has(key) || typeof value !== 'string' || value.length > 3000) return res.status(400).json({message:'Kontent noto‘g‘ri.'});
      await pool.query('INSERT INTO site_content(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',[key,value]);
    }
    res.json({ok:true});
  } catch(e){next(e);}
});
app.post('/api/admin/password', requireAdmin, sameOrigin, async (req,res,next)=>{
  try {
    const { currentPassword, newPassword }=req.body||{};
    const r=await pool.query('SELECT * FROM admins WHERE id=$1',[req.admin.id]);
    if(typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<12||newPassword.length>128) return res.status(400).json({message:'Yangi parol kamida 12 belgi bo‘lsin.'});
    const old=await passwordHash(currentPassword,r.rows[0].password_salt);
    if(!constantTimeEqual(old,r.rows[0].password_hash)) return res.status(401).json({message:'Joriy parol xato.'});
    const salt=crypto.randomBytes(16).toString('hex');
    await pool.query('UPDATE admins SET password_hash=$2,password_salt=$3 WHERE id=$1',[req.admin.id,await passwordHash(newPassword,salt),salt]);
    await pool.query('DELETE FROM admin_sessions WHERE admin_id=$1',[req.admin.id]);
    res.clearCookie('archvision_sid',{httpOnly:true,secure:isProduction,sameSite:'strict',path:'/'});
    res.json({message:'Parol yangilandi. Qayta kiring.'});
  } catch(e){next(e);}
});

app.use((err,_req,res,_next)=>{
  console.error('Request failed:', err && err.message ? err.message : 'unknown');
  if (res.headersSent) return;
  res.status(500).json({message:'Serverda xatolik yuz berdi. Keyinroq urinib ko‘ring.'});
});

if (require.main === module) {
  initDatabase().then(()=>{
    void telegramBot.processPending(pool);
    const server=app.listen(PORT,'0.0.0.0',()=>{
      console.log('ARCHVISION server listening on ' + PORT);
      const publicUrl=process.env.RENDER_EXTERNAL_URL;
      if(publicUrl) telegramBot.registerWebhook(publicUrl).then(()=>console.log('Telegram admin webhook connected.')).catch(error=>console.error('Telegram webhook setup failed:',error.message));
      else console.log('RENDER_EXTERNAL_URL is missing; Telegram commands need a public HTTPS URL.');
    });
  })
    .catch(error=>{console.error('Startup failed:',error.message);process.exit(1);});
}
module.exports={app,initDatabase,passwordHash,hashToken,sendTelegram,deliverInquiry};
