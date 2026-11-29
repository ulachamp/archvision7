'use strict';

const crypto = require('node:crypto');
const { safeText, projectInput, serviceInput } = require('./validation');

const BOT_TOKEN = process.env.BOT_TOKEN || '';
const ADMIN_CHAT_ID = String(process.env.CHAT_ID || '');
const ADMIN_USER_ID = process.env.ADMIN_USER_ID ? String(process.env.ADMIN_USER_ID) : '';
const pathSecret = crypto.createHmac('sha256', BOT_TOKEN || 'missing-bot-token').update('archvision-webhook-path').digest('hex').slice(0, 36);
const headerSecret = crypto.createHmac('sha256', BOT_TOKEN || 'missing-bot-token').update('archvision-webhook-header').digest('hex');
const webhookPath = '/telegram/webhook/' + pathSecret;
let busy = false;
let retryInquiryDelivery = async () => false;

const textKeys = {
  heroDesc: 'Bosh sahifa: qisqa izoh',
  introDesc: 'Kirish bo‘limi',
  aboutDesc: 'Biz haqimizda',
  contactDesc: 'Aloqa bo‘limi izohi',
  contactPhone: 'Telefon',
  contactEmail: 'Email'
};

function isAdminUpdate(update) {
  const message = update.message || update.callback_query?.message;
  const sender = update.message?.from?.id || update.callback_query?.from?.id;
  if (!message || !sender || !ADMIN_CHAT_ID) return false;
  if (String(message.chat.id) !== ADMIN_CHAT_ID) return false;
  if (ADMIN_USER_ID && String(sender) !== ADMIN_USER_ID) return false;
  if (!ADMIN_USER_ID && String(message.chat.id) !== String(sender)) return false;
  if (!ADMIN_USER_ID && String(message.chat.id).startsWith('-')) return false;
  return true;
}
function constantEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}
async function telegram(method, payload) {
  if (!BOT_TOKEN) throw new Error('Telegram bot sozlanmagan.');
  const response = await fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/' + method, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(12000)
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.ok) throw new Error('Telegram API so‘rovni bajarmadi.');
  return result.result;
}
function inline(rows) { return { inline_keyboard: rows }; }
async function send(chatId, text, keyboard) {
  const payload = { chat_id: chatId, text };
  if (keyboard) payload.reply_markup = keyboard;
  return telegram('sendMessage', payload);
}
async function show(chatId, text, keyboard, messageId) {
  if (messageId) {
    try {
      return await telegram('editMessageText', { chat_id: chatId, message_id: messageId, text, reply_markup: keyboard || { inline_keyboard: [] } });
    } catch (_) { /* If the old bot message cannot be edited, send a new menu. */ }
  }
  return send(chatId, text, keyboard);
}
async function answerCallback(id, text) {
  try { await telegram('answerCallbackQuery', { callback_query_id: id, text: text || '' }); } catch (_) {}
}
function homeKeyboard() {
  return inline([
    [{ text: '📊 Hisobot', callback_data: 'home:stats' }, { text: '📩 Murojaatlar', callback_data: 'home:inquiries' }],
    [{ text: '🏗 Loyihalar', callback_data: 'home:projects' }, { text: '🛠 Xizmatlar', callback_data: 'home:services' }],
    [{ text: '✏️ Sayt matnlari', callback_data: 'home:content' }]
  ]);
}
async function getState(pool, chatId) {
  const r = await pool.query('SELECT state FROM telegram_bot_state WHERE chat_id=$1', [String(chatId)]);
  return r.rowCount ? r.rows[0].state : null;
}
async function setState(pool, chatId, state) {
  await pool.query('INSERT INTO telegram_bot_state(chat_id,state,updated_at) VALUES($1,$2::jsonb,now()) ON CONFLICT(chat_id) DO UPDATE SET state=EXCLUDED.state,updated_at=now()', [String(chatId), JSON.stringify(state)]);
}
async function clearState(pool, chatId) {
  await pool.query('DELETE FROM telegram_bot_state WHERE chat_id=$1', [String(chatId)]);
}
async function menu(pool, chatId, messageId) {
  await clearState(pool, chatId);
  return show(chatId, 'ARCHVISION.7 boshqaruv menyusi\n\nKerakli bo‘limni tanlang. Istalgan payt /admin yuborib shu menyuga qaytasiz.', homeKeyboard(), messageId);
}
async function dashboard(pool, chatId, messageId) {
  const [p,i,n,v] = await Promise.all([
    pool.query('SELECT count(*)::int AS n FROM projects'),
    pool.query('SELECT count(*)::int AS n FROM inquiries'),
    pool.query("SELECT count(*)::int AS n FROM inquiries WHERE status='new'"),
    pool.query("SELECT COALESCE(sum(views),0)::int AS n FROM site_daily_views WHERE day>=current_date-interval '29 days'")
  ]);
  const text='📊 Hisobot\n\nJami loyiha: '+p.rows[0].n+'\nJami murojaat: '+i.rows[0].n+'\nYangi murojaat: '+n.rows[0].n+'\n30 kunlik ko‘rish: '+v.rows[0].n;
  return show(chatId,text,inline([[{text:'⬅️ Menyu',callback_data:'home:menu'}]]),messageId);
}
async function listInquiries(pool, chatId, messageId) {
  const r=await pool.query('SELECT id,name,phone,status,telegram_status,created_at FROM inquiries ORDER BY created_at DESC LIMIT 10');
  const rows=r.rows.map(x=>[{text:(x.status==='new'?'🆕 ':x.status==='viewed'?'👁 ':'✅ ')+x.name+' · '+x.phone,callback_data:'inq:'+x.id}]);
  rows.push([{text:'⬅️ Menyu',callback_data:'home:menu'}]);
  return show(chatId,r.rowCount?'📩 So‘nggi murojaatlar (10 tagacha):':'Hozircha murojaat yo‘q.',inline(rows),messageId);
}
async function inquiryDetail(pool, chatId, id, messageId) {
  const r=await pool.query('SELECT * FROM inquiries WHERE id=$1',[id]);
  if(!r.rowCount) return show(chatId,'Murojaat topilmadi.',inline([[{text:'⬅️ Murojaatlar',callback_data:'home:inquiries'}]]),messageId);
  const x=r.rows[0];
  const body='📩 MUROJAAT\n\nIsm: '+x.name+'\nTelefon: '+x.phone+'\nHolat: '+x.status+'\nTelegram: '+x.telegram_status+(x.telegram_error?'\nXato: '+x.telegram_error:'')+'\nSana: '+new Date(x.created_at).toLocaleString('uz-UZ')+'\n\nXabar:\n'+x.message;
  return show(chatId,body,inline([
    [{text:'👁 Ko‘rildi',callback_data:'inq:seen:'+id},{text:'✅ Yakunlash',callback_data:'inq:done:'+id}],
    [{text:'🔁 Telegramga yuborish',callback_data:'inq:retry:'+id}],
    [{text:'🗑 O‘chirish',callback_data:'inq:delete:'+id}],
    [{text:'⬅️ Ro‘yxat',callback_data:'home:inquiries'}]
  ]),messageId);
}
async function listProjects(pool, chatId, messageId) {
  const r=await pool.query('SELECT id,title,status FROM projects ORDER BY created_at DESC LIMIT 20');
  const rows=r.rows.map(x=>[{text:(x.status==='published'?'🟢 ':'⚪ ')+x.title,callback_data:'project:'+x.id}]);
  rows.unshift([{text:'➕ Loyiha qo‘shish',callback_data:'project:add'}]);
  rows.push([{text:'⬅️ Menyu',callback_data:'home:menu'}]);
  return show(chatId,r.rowCount?'🏗 Loyihalar:':'Loyiha yo‘q. Yangi loyiha qo‘shing:',inline(rows),messageId);
}
async function projectDetail(pool, chatId, id, messageId) {
  const r=await pool.query('SELECT id,title,description,category,status FROM projects WHERE id=$1',[id]);
  if(!r.rowCount) return show(chatId,'Loyiha topilmadi.',inline([[{text:'⬅️ Loyihalar',callback_data:'home:projects'}]]),messageId);
  const p=r.rows[0];
  return show(chatId,'🏗 '+p.title+'\n\nTurkum: '+p.category+'\nHolat: '+p.status+'\n\n'+(p.description||'Tavsif yo‘q.'),inline([
    [{text:'✏️ Tahrirlash',callback_data:'project:edit:'+id}],
    [{text:p.status==='published'?'⏸ Qoralamaga o‘tkazish':'🌐 Saytda chiqarish',callback_data:'project:toggle:'+id}],
    [{text:'🗑 O‘chirish',callback_data:'project:delete:'+id}],
    [{text:'⬅️ Loyihalar',callback_data:'home:projects'}]
  ]),messageId);
}
async function projectEditMenu(chatId,id,messageId,title) {
  return show(chatId,'Qaysi qismini o‘zgartirasiz? '+(title||''),inline([
    [{text:'Nomi',callback_data:'project:field:title:'+id},{text:'Turkum',callback_data:'project:field:category:'+id}],
    [{text:'Tavsif',callback_data:'project:field:description:'+id},{text:'Rasm',callback_data:'project:field:image:'+id}],
    [{text:'⬅️ Loyiha',callback_data:'project:'+id}]
  ]),messageId);
}
async function listServices(pool,chatId,messageId) {
  const r=await pool.query('SELECT id,title FROM services ORDER BY sort_order,id');
  const rows=r.rows.map(x=>[{text:x.title,callback_data:'service:'+x.id}]);
  rows.unshift([{text:'➕ Xizmat qo‘shish',callback_data:'service:add'}]);
  rows.push([{text:'⬅️ Menyu',callback_data:'home:menu'}]);
  return show(chatId,r.rowCount?'🛠 Xizmatlar:':'Xizmatlar hali qo‘shilmagan.',inline(rows),messageId);
}
async function serviceDetail(pool,chatId,id,messageId) {
  const r=await pool.query('SELECT * FROM services WHERE id=$1',[id]);
  if(!r.rowCount) return show(chatId,'Xizmat topilmadi.',inline([[{text:'⬅️ Xizmatlar',callback_data:'home:services'}]]),messageId);
  const x=r.rows[0];
  return show(chatId,'🛠 '+x.title+'\n\n'+(x.description||'Tavsif yo‘q.'),inline([
    [{text:'✏️ Tahrirlash',callback_data:'service:edit:'+id},{text:'🗑 O‘chirish',callback_data:'service:delete:'+id}],
    [{text:'⬅️ Xizmatlar',callback_data:'home:services'}]
  ]),messageId);
}
async function contentMenu(pool,chatId,messageId) {
  const r=await pool.query('SELECT key,value FROM site_content');
  const values=Object.fromEntries(r.rows.map(x=>[x.key,x.value]));
  const rows=Object.entries(textKeys).map(([key,label])=>[{text:label+(values[key]?' ✓':''),callback_data:'content:'+key}]);
  rows.push([{text:'⬅️ Menyu',callback_data:'home:menu'}]);
  return show(chatId,'✏️ Sayt matnlari\nMaydonni tanlang va yangi matnni yuboring.',inline(rows),messageId);
}

async function startProjectAdd(pool,chatId) {
  await setState(pool,chatId,{flow:'project-add',step:'title',data:{}});
  return send(chatId,'Yangi loyiha nomini yozing. Bekor qilish uchun /cancel yuboring.');
}
async function startServiceAdd(pool,chatId) {
  await setState(pool,chatId,{flow:'service-add',step:'title',data:{}});
  return send(chatId,'Xizmat nomini yozing. Bekor qilish uchun /cancel yuboring.');
}
async function downloadPhoto(fileId) {
  const info=await telegram('getFile',{file_id:fileId});
  if(info.file_size&&info.file_size>4*1024*1024) throw new Error('Rasm 4 MB dan kichik bo‘lsin.');
  const response=await fetch('https://api.telegram.org/file/bot'+BOT_TOKEN+'/'+info.file_path,{signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw new Error('Telegram rasmini olib bo‘lmadi.');
  const data=Buffer.from(await response.arrayBuffer());
  if(data.length>4*1024*1024) throw new Error('Rasm 4 MB dan kichik bo‘lsin.');
  let type='image/jpeg';
  if(data[0]===0x89&&data[1]===0x50&&data[2]===0x4e&&data[3]===0x47) type='image/png';
  else if(data.subarray(0,4).toString()==='RIFF'&&data.subarray(8,12).toString()==='WEBP') type='image/webp';
  else if(data[0]!==0xff||data[1]!==0xd8) throw new Error('Faqat JPG, PNG yoki WebP rasm yuboring.');
  return 'data:'+type+';base64,'+data.toString('base64');
}
async function saveNewProject(pool,chatId,state,imageData) {
  const input=projectInput({title:state.data.title,category:state.data.category,description:state.data.description,status:'published',imageData:imageData||undefined});
  if(!input) throw new Error('Loyiha ma’lumoti noto‘g‘ri. /admin menyusidan qayta urinib ko‘ring.');
  const id=crypto.randomUUID();
  await pool.query('INSERT INTO projects(id,title,description,category,status,image_data,image_type) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,input.title,input.description,input.category,input.status,input.imageData,input.imageType]);
  await clearState(pool,chatId);
  return send(chatId,'✅ Loyiha qo‘shildi: '+input.title,inline([[{text:'🏗 Loyihalar',callback_data:'home:projects'},{text:'🏠 Menyu',callback_data:'home:menu'}]]));
}
async function processState(pool,chatId,message,state) {
  const value=safeText(message.text||'',3000);
  if(state.flow==='project-add') {
    if(state.step==='title') { if(value.length<2)return send(chatId,'Nom kamida 2 belgi bo‘lsin. Qayta yozing.');state.data.title=value;state.step='category';await setState(pool,chatId,state);return send(chatId,'Turkumini yozing (masalan: house, interior).'); }
    if(state.step==='category') { state.data.category=value||'other';state.step='description';await setState(pool,chatId,state);return send(chatId,'Qisqa tavsif yozing yoki /skip yuboring.'); }
    if(state.step==='description') { state.data.description=value==='/skip'?'':value;state.step='image';await setState(pool,chatId,state);return send(chatId,'Loyiha rasmini yuboring yoki rasmsiz saqlash uchun /skip yuboring. JPG, PNG yoki WebP, 4 MB gacha.'); }
    if(state.step==='image') {
      if(value==='/skip')return saveNewProject(pool,chatId,state,null);
      const photos=message.photo||[];
      if(!photos.length)return send(chatId,'Rasm yuboring yoki /skip yozing.');
      try{return await saveNewProject(pool,chatId,state,await downloadPhoto(photos[photos.length-1].file_id));}catch(e){return send(chatId,e.message);}
    }
  }
  if(state.flow==='project-edit') {
    if(state.field==='image') {
      const photos=message.photo||[];
      if(!photos.length)return send(chatId,'Yangi rasm yuboring yoki /cancel yozing.');
      try {
        const uri=await downloadPhoto(photos[photos.length-1].file_id);
        const match=uri.match(/^data:(image\/(?:jpeg|png|webp));base64,(.*)$/);
        await pool.query('UPDATE projects SET image_data=$2,image_type=$3,updated_at=now() WHERE id=$1',[state.id,match[2],match[1]]);
        await clearState(pool,chatId);return send(chatId,'✅ Loyiha rasmi yangilandi.',inline([[{text:'🏗 Loyihalar',callback_data:'home:projects'}]]));
      }catch(e){return send(chatId,e.message);}
    }
    if(value.length<1)return send(chatId,'Matn bo‘sh bo‘lmasin. Qayta yuboring.');
    const allowed={title:'title',category:'category',description:'description'};
    const column=allowed[state.field];
    if(!column)return send(chatId,'Maydon noto‘g‘ri.');
    await pool.query('UPDATE projects SET '+column+'=$2,updated_at=now() WHERE id=$1',[state.id,value]);
    await clearState(pool,chatId);return send(chatId,'✅ Loyiha yangilandi.',inline([[{text:'🏗 Loyihalar',callback_data:'home:projects'}]]));
  }
  if(state.flow==='service-add') {
    if(state.step==='title') { if(value.length<2)return send(chatId,'Nom kamida 2 belgi bo‘lsin.');state.data.title=value;state.step='description';await setState(pool,chatId,state);return send(chatId,'Xizmat tavsifini yozing yoki /skip yuboring.'); }
    if(state.step==='description') { state.data.description=value==='/skip'?'':value;const input=serviceInput({title:state.data.title,description:state.data.description,sortOrder:0});if(!input)return send(chatId,'Xizmat ma’lumoti noto‘g‘ri.');await pool.query('INSERT INTO services(id,title,description,sort_order) VALUES($1,$2,$3,COALESCE((SELECT max(sort_order)+1 FROM services),0))',[crypto.randomUUID(),input.title,input.description]);await clearState(pool,chatId);return send(chatId,'✅ Xizmat qo‘shildi.',inline([[{text:'🛠 Xizmatlar',callback_data:'home:services'}]])); }
  }
  if(state.flow==='service-edit') {
    if(state.step==='title') { if(value.length<2)return send(chatId,'Nom kamida 2 belgi bo‘lsin.');state.data.title=value;state.step='description';await setState(pool,chatId,state);return send(chatId,'Yangi tavsifni yuboring yoki /skip yozib bo‘sh qoldiring.'); }
    if(state.step==='description') { state.data.description=value==='/skip'?'':value;const input=serviceInput({title:state.data.title,description:state.data.description,sortOrder:state.data.sortOrder});await pool.query('UPDATE services SET title=$2,description=$3 WHERE id=$1',[state.id,input.title,input.description]);await clearState(pool,chatId);return send(chatId,'✅ Xizmat yangilandi.',inline([[{text:'🛠 Xizmatlar',callback_data:'home:services'}]])); }
  }
  if(state.flow==='content-edit') {
    const key=state.key;if(!textKeys[key])return send(chatId,'Maydon topilmadi.');
    await pool.query('INSERT INTO site_content(key,value) VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now()',[key,value]);
    await clearState(pool,chatId);return send(chatId,'✅ Sayt matni saqlandi: '+textKeys[key],inline([[{text:'✏️ Sayt matnlari',callback_data:'home:content'},{text:'🏠 Menyu',callback_data:'home:menu'}]]));
  }
  await clearState(pool,chatId);return send(chatId,'Holat topilmadi. /admin deb menyuni oching.');
}

async function onMessage(pool,message) {
  const chatId=String(message.chat.id), text=String(message.text||'').trim();
  if(/^\/cancel(?:@\w+)?$/.test(text)){await clearState(pool,chatId);return send(chatId,'Bekor qilindi.',homeKeyboard());}
  if(/^\/admin(?:@\w+)?(?:\s|$)/.test(text))return menu(pool,chatId);
  if(/^\/start(?:@\w+)?(?:\s|$)/.test(text))return send(chatId,'Admin menyusini ochish uchun /admin yuboring.');
  const state=await getState(pool,chatId);
  if(state)return processState(pool,chatId,message,state);
  if(/^\/help(?:@\w+)?$/.test(text))return send(chatId,'Menyuni ochish: /admin\nJarayonni bekor qilish: /cancel');
}
async function onCallback(pool,query) {
  const data=String(query.data||''), chatId=String(query.message.chat.id), messageId=query.message.message_id;
  await answerCallback(query.id);
  if(data==='home:menu')return menu(pool,chatId,messageId);
  if(data==='home:stats')return dashboard(pool,chatId,messageId);
  if(data==='home:inquiries')return listInquiries(pool,chatId,messageId);
  if(data==='home:projects')return listProjects(pool,chatId,messageId);
  if(data==='home:services')return listServices(pool,chatId,messageId);
  if(data==='home:content')return contentMenu(pool,chatId,messageId);
  if(data.startsWith('inq:seen:')||data.startsWith('inq:done:')) {
    const parts=data.split(':'),id=parts[2],status=parts[1]==='seen'?'viewed':'completed';
    await pool.query('UPDATE inquiries SET status=$2 WHERE id=$1',[id,status]);return inquiryDetail(pool,chatId,id,messageId);
  }
  if(data.startsWith('inq:retry:')) {const id=data.slice('inq:retry:'.length);let sent=false;try{sent=await retryInquiryDelivery(id);}catch(_){}await answerCallback(query.id,sent?'Telegramga yuborildi.':'Yuborilmadi.');return inquiryDetail(pool,chatId,id,messageId);}
  if(data.startsWith('inq:delete:')) {const id=data.slice('inq:delete:'.length);return show(chatId,'Murojaatni o‘chirishni tasdiqlaysizmi?',inline([[{text:'Ha, o‘chirish',callback_data:'inq:deleteyes:'+id},{text:'Bekor',callback_data:'inq:'+id}]]),messageId);}
  if(data.startsWith('inq:deleteyes:')) {await pool.query('DELETE FROM inquiries WHERE id=$1',[data.slice('inq:deleteyes:'.length)]);return listInquiries(pool,chatId,messageId);}
  if(data.startsWith('inq:'))return inquiryDetail(pool,chatId,data.slice(4),messageId);
  if(data==='project:add')return startProjectAdd(pool,chatId);
  if(data.startsWith('project:toggle:')) {const id=data.slice('project:toggle:'.length);await pool.query("UPDATE projects SET status=CASE WHEN status='published' THEN 'draft' ELSE 'published' END,updated_at=now() WHERE id=$1",[id]);return projectDetail(pool,chatId,id,messageId);}
  if(data.startsWith('project:delete:')) {const id=data.slice('project:delete:'.length);return show(chatId,'Loyihani o‘chirishni tasdiqlaysizmi?',inline([[{text:'Ha, o‘chirish',callback_data:'project:deleteyes:'+id},{text:'Bekor',callback_data:'project:'+id}]]),messageId);}
  if(data.startsWith('project:deleteyes:')) {await pool.query('DELETE FROM projects WHERE id=$1',[data.slice('project:deleteyes:'.length)]);return listProjects(pool,chatId,messageId);}
  if(data.startsWith('project:edit:')) {const id=data.slice('project:edit:'.length);return projectEditMenu(chatId,id,messageId);}
  if(data.startsWith('project:field:')) {const parts=data.split(':'),field=parts[2],id=parts[3];if(!['title','category','description','image'].includes(field))return;await setState(pool,chatId,{flow:'project-edit',id,field});return send(chatId,field==='image'?'Yangi rasm yuboring. Bekor qilish uchun /cancel.':'Yangi qiymatni yuboring. Bekor qilish uchun /cancel.');}
  if(data.startsWith('project:'))return projectDetail(pool,chatId,data.slice(8),messageId);
  if(data==='service:add')return startServiceAdd(pool,chatId);
  if(data.startsWith('service:delete:')) {const id=data.slice('service:delete:'.length);return show(chatId,'Xizmatni o‘chirishni tasdiqlaysizmi?',inline([[{text:'Ha, o‘chirish',callback_data:'service:deleteyes:'+id},{text:'Bekor',callback_data:'service:'+id}]]),messageId);}
  if(data.startsWith('service:deleteyes:')) {await pool.query('DELETE FROM services WHERE id=$1',[data.slice('service:deleteyes:'.length)]);return listServices(pool,chatId,messageId);}
  if(data.startsWith('service:edit:')) {const id=data.slice('service:edit:'.length),r=await pool.query('SELECT * FROM services WHERE id=$1',[id]);if(!r.rowCount)return listServices(pool,chatId,messageId);await setState(pool,chatId,{flow:'service-edit',step:'title',id,data:{sortOrder:r.rows[0].sort_order}});return send(chatId,'Xizmat uchun yangi nom yozing. /cancel bekor qiladi.');}
  if(data.startsWith('service:'))return serviceDetail(pool,chatId,data.slice(8),messageId);
  if(data.startsWith('content:')) {const key=data.slice(8);if(!textKeys[key])return;await setState(pool,chatId,{flow:'content-edit',key});return send(chatId,textKeys[key]+' uchun yangi matnni yuboring. /cancel bekor qiladi.');}
}

async function handleUpdate(pool,update) {
  if(!isAdminUpdate(update))return;
  if(update.message)return onMessage(pool,update.message);
  if(update.callback_query)return onCallback(pool,update.callback_query);
}
async function processPending(pool) {
  if(busy)return;
  busy=true;
  try {
    for (;;) {
      const r=await pool.query('SELECT update_id,body FROM telegram_bot_updates WHERE processed_at IS NULL ORDER BY update_id LIMIT 1');
      if(!r.rowCount)break;
      const row=r.rows[0];
      try { await handleUpdate(pool,row.body); await pool.query('UPDATE telegram_bot_updates SET processed_at=now() WHERE update_id=$1',[row.update_id]); }
      catch(error) { console.error('Telegram update processing failed:',error.message);break; }
    }
  } finally {busy=false;}
}
async function registerWebhook(baseUrl) {
  if(!BOT_TOKEN||!baseUrl)return false;
  await telegram('setWebhook',{url:String(baseUrl).replace(/\/$/,'')+webhookPath,secret_token:headerSecret,allowed_updates:['message','callback_query']});
  return true;
}
function setInquiryDelivery(handler) { retryInquiryDelivery=typeof handler==='function'?handler:async()=>false; }
async function receiveWebhook(pool,req,res) {
  if(!constantEqual(req.get('x-telegram-bot-api-secret-token'),headerSecret))return res.sendStatus(403);
  const update=req.body;
  if(!update||!Number.isInteger(update.update_id))return res.sendStatus(400);
  try { await pool.query('INSERT INTO telegram_bot_updates(update_id,body) VALUES($1,$2::jsonb) ON CONFLICT(update_id) DO NOTHING',[update.update_id,JSON.stringify(update)]); }
  catch(error) { console.error('Telegram update could not be stored:',error.message);return res.sendStatus(503); }
  res.sendStatus(200);
  void processPending(pool);
}
module.exports={webhookPath,registerWebhook,receiveWebhook,processPending,setInquiryDelivery,isAdminUpdate,constantEqual};
