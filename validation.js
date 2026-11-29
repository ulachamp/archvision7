'use strict';
function safeText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}
function contactInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const name=safeText(body.name,80), phone=safeText(body.phone,40), message=safeText(body.message,2000);
  if(name.length<2||phone.length<6||!/^[+()0-9\s.-]{6,40}$/.test(phone)||message.length<2) return null;
  return {name,phone,message};
}
function projectInput(body) {
  if(!body||typeof body!=='object'||Array.isArray(body)) return null;
  const title=safeText(body.title,120), description=safeText(body.description||'',3000), category=safeText(body.category||'other',50), status=body.status||'published';
  if(title.length<2||!['draft','published'].includes(status)) return null;
  let imageData=null,imageType=null;
  if(body.imageData!==undefined&&body.imageData!==null&&body.imageData!=='') {
    if(typeof body.imageData!=='string'||body.imageData.length>5_600_000) return null;
    const match=body.imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+=*)$/);
    if(!match||Buffer.byteLength(match[2],'base64')>4*1024*1024) return null;
    imageType=match[1];imageData=match[2];
  }
  return {title,description,category,status,imageData,imageType};
}
function serviceInput(body) {
  if(!body||typeof body!=='object'||Array.isArray(body)) return null;
  const title=safeText(body.title,120), description=safeText(body.description||'',1200), sortOrder=Number(body.sortOrder||0);
  if(title.length<2||!Number.isInteger(sortOrder)||sortOrder<0||sortOrder>999) return null;
  return {title,description,sortOrder};
}
module.exports={safeText,contactInput,projectInput,serviceInput};
