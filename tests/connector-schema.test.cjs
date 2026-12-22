'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
test('Connector preview still accepts JSON maps and rejects non-record arguments',async()=>{
 const {invocationSchema,driverMessageSchema}=await import('../scripts/connector-preview/protocol.mjs');
 const params={connectorId:'sample',actionName:'list',arguments:{items:[1,2],next:null}};
 assert.deepEqual(invocationSchema.parse(params),params);
 for(const value of [null,[],true])assert.equal(invocationSchema.safeParse({...params,arguments:value}).success,false);
 assert.equal(invocationSchema.safeParse({...params,extra:'invalid'}).success,false);
 const reply={jsonrpc:'2.0',id:'12345678-1234-4234-8234-123456789012',result:{ok:true}};
 assert.deepEqual(driverMessageSchema.parse(reply),reply);
});
