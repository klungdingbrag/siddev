const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");
const source = fs.readFileSync("assets/js/owner-access.js","utf8");
const urls = [...source.matchAll(/\["(https:[^"]+)"/g)].map(m=>m[1]);
const secret = crypto.randomBytes(32).toString("hex");

for (const [idx,path] of ["code/Code.gs","code-invoice/Code.gs"].entries()) {
  function fixture(){
    const props={OWNER_ACCESS_MODE:"owner",OWNER_ACCESS_KEY:secret};
    const store=new Map(), calls=[];
    const server=vm.createContext({
      PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null})},
      CacheService:{getScriptCache:()=>({get:k=>store.get(k),put:(k,v)=>store.set(k,v)})},
      Utilities:{getUuid:crypto.randomUUID,Charset:{},DigestAlgorithm:{},
        computeDigest:(_,s)=>crypto.createHash("sha256").update(s).digest(),
        base64EncodeWebSafe:b=>b.toString("base64url")},
      ContentService:{MimeType:{JSON:"json"},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}
    });
    vm.runInContext(fs.readFileSync(path,"utf8"),server);
    server.ownerReadD4B_=e=>{calls.push("read");return {success:true,data:e.parameter.action}};
    server.ownerWriteD4B_=e=>{calls.push("write");return {success:true,data:JSON.parse(e.postData.contents)}};
    const post=(data,parameter={})=>server.doPost({parameter,postData:{contents:JSON.stringify(data)}});
    return {server,post,props,calls,store};
  }
  test(path+" denies anonymous, expired, bad config and wrong key before dispatch",()=>{
    const {server,post,props,calls,store}=fixture();
    for(const parameter of [{},{mode:"bridge"},{action:"piutang"},{action:"getInvoice",ownerSession:secret}])
      assert.equal(server.doGet({parameter}).code,"OWNER_REQUIRED");
    assert.equal(post({action:"saveInvoice"}).code,"OWNER_REQUIRED");
    assert.equal(post({action:"ownerLogin",accessKey:"wrong"}).code,"OWNER_INVALID");
    const {ownerSession}=post({action:"ownerLogin",accessKey:secret}).data;
    for(const k of store.keys())store.set(k,"1");
    assert.equal(post({ownerSession}).code,"OWNER_REQUIRED");
    props.OWNER_ACCESS_KEY="";
    assert.equal(post({ownerSession}).code,"OWNER_CONFIG");
    assert.equal(calls.length,0);
    props.OWNER_ACCESS_MODE="legacy";
    assert.equal(server.doGet({parameter:{action:"piutang"}}).success,true);
  });
  test(path+" concurrent reads share login, write once, no credential in URL or business data",async()=>{
    const {server,post,calls}=fixture();
    let prompts=0;
    const browser=vm.createContext({window:{},URL,document:{
      body:{append(){}},createElement:()=>({showModal(){prompts++;this.returnValue="ok";this.onclose()},
        querySelector:()=>({value:secret}),remove(){},style:{}})},
      fetch:async(url,options)=>{
        assert.ok(!url.includes(secret));
        const params=Object.fromEntries(new URL(url).searchParams);
        const out=options.method==="POST"?post(JSON.parse(options.body),params):server.doGet({parameter:params});
        return {ok:true,text:async()=>JSON.stringify(out),json:async()=>out};
      }});
    vm.runInContext(source,browser);
    const request=browser.window.ownerFetchD4B, signal=new AbortController().signal;
    const url=urls[idx]+"?action=listInvoices";
    const responses=await Promise.all([request(url,{signal}),request(url,{signal})]);
    for(const r of responses)assert.equal(JSON.parse(await r.text()).data,"listInvoices");
    const payload={action:"saveInvoice",invoiceId:"example"};
    const written=await request(urls[idx],{method:"POST",body:JSON.stringify(payload),signal});
    assert.deepEqual(JSON.parse(await written.text()).data,payload);
    assert.equal(prompts,1);
    assert.deepEqual(calls,["read","read","write"]);
  });
}

test("actual protected dispatch routes read and write without a second dispatch",()=>{
  for(const path of ["code/Code.gs","code-invoice/Code.gs"]){
    const props={OWNER_ACCESS_MODE:"owner",OWNER_ACCESS_KEY:secret};
    const store=new Map();
    const server=vm.createContext({
      PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null})},
      CacheService:{getScriptCache:()=>({get:k=>store.get(k),put:(k,v)=>store.set(k,v)})},
      Utilities:{getUuid:crypto.randomUUID,Charset:{},DigestAlgorithm:{},
        computeDigest:(_,s)=>crypto.createHash("sha256").update(s).digest(),
        base64EncodeWebSafe:b=>b.toString("base64url")},
      ContentService:{MimeType:{JSON:"json"},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})}
    });
    vm.runInContext(fs.readFileSync(path,"utf8"),server);
    const post=(data,parameter={})=>server.doPost({parameter,postData:{contents:JSON.stringify(data)}});
    const {ownerSession}=post({action:"ownerLogin",accessKey:secret}).data;
    const sid=path==="code/Code.gs";
    let writes=0;
    server.serverHealth=()=>({ok:true});
    server.getInvoice=id=>({ok:id==="X"});
    server.processPiutangPdf6D2JobV1=server.saveBonusPayment=data=>{writes++;return {ok:sid?data==="X":data.operationId==="X"&&!data.ownerSession}};
    const query=sid?{action:"serverHealth"}:{action:"getInvoice",invoiceId:"X"};
    assert.equal(post({ownerRead:true,ownerSession},query).data.ok,true);
    const write=sid?{action:"pdfPiutang6D2JobProcess",job_id:"X"}:{action:"saveBonusPaymentChecked",operationId:"X"};
    assert.equal(post(write).code,"OWNER_REQUIRED");
    assert.equal(post({...write,ownerSession}).data.ok,true);
    assert.equal(writes,1);
  }
});
