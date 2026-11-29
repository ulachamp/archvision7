'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
process.env.CHAT_ID='123456789';
delete process.env.ADMIN_USER_ID;
const {isAdminUpdate,constantEqual,webhookPath}=require('./telegram-bot');
test('admin bot accepts /admin updates only from the configured private chat',()=>{
  assert.equal(isAdminUpdate({message:{chat:{id:123456789},from:{id:123456789},text:'/admin'}}),true);
  assert.equal(isAdminUpdate({message:{chat:{id:123456789},from:{id:999},text:'/admin'}}),false);
  assert.equal(isAdminUpdate({message:{chat:{id:77},from:{id:77},text:'/admin'}}),false);
});
test('webhook secret comparison rejects mismatches',()=>{
  assert.equal(constantEqual('safe-secret','safe-secret'),true);
  assert.equal(constantEqual('safe-secret','other-secret'),false);
  assert.match(webhookPath,/^\/telegram\/webhook\/[a-f0-9]{36}$/);
});
