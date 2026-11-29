'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {contactInput,projectInput,serviceInput}=require('./validation');
test('contact validation accepts normal values and rejects injected markup controls',()=>{
  assert.deepEqual(contactInput({name:'Ali',phone:'+998 90 123 45 67',message:'Uy loyihasi'}),{name:'Ali',phone:'+998 90 123 45 67',message:'Uy loyihasi'});
  assert.equal(contactInput({name:'<x>',phone:'not-a-phone',message:'x'}),null);
});
test('project validation bounds image types and payload sizes',()=>{
  assert.equal(projectInput({title:'Villa',status:'published'}).title,'Villa');
  assert.equal(projectInput({title:'Villa',status:'public'}),null);
  assert.equal(projectInput({title:'Villa',imageData:'data:image/svg+xml;base64,PHN2Zz4='}),null);
});
test('service input requires a bounded title and integer ordering',()=>{
  assert.equal(serviceInput({title:'Interior',sortOrder:2}).sortOrder,2);
  assert.equal(serviceInput({title:'x',sortOrder:-1}),null);
});
