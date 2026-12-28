const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");

function fixture() {
  const ctx=vm.createContext({
    console:{error(){}},
    ContentService:{
      MimeType:{JSON:"json"},
      createTextOutput:body=>({setMimeType:()=>JSON.parse(body)})
    }
  });
  for(const file of ["Code","Dashboard_Piutang_B6A"])
    vm.runInContext(fs.readFileSync("code/"+file+".gs","utf8"),ctx);
  ctx.getPiutangPelangganLaporan=()=>({data:[{}],total_piutang:75});
  ctx.getPiutangPelangganPageV1_=(cursor,limit)=>({cursor,limit});
  ctx.apiRequest=(action,params)=>ctx.doGet({parameter:{action,...params}});
  vm.runInContext(fs.readFileSync("assets/js/api/endpoints.js","utf8")
    .replace(/^import .*$/gm,"").replace("export const api","this.api"),ctx);
  return ctx;
}

test("B6A dashboard alone opts in, ordinary and paged reports retain contracts",()=>{
  const ctx=fixture();
  let reads=0;
  ctx.sidRetailQuery=()=>{
    reads++;
    return {status:"success",data:[{total_piutang:"75.00",total_processed_transactions:"1"}]};
  };
  const result=ctx.api.dashboardPiutangSummary();
  assert.equal(result.success,true);
  assert.deepEqual(result.data,{total_piutang:75,total_processed_transactions:1});
  assert.equal(ctx.api.piutang().data.data.length,1);
  assert.equal(ctx.api.piutang({view:"other"}).data.data.length,1);
  assert.deepEqual(ctx.api.piutangPage("cursor",500).data,{cursor:"cursor",limit:500});
  assert.equal(reads,1);
});

test("B6A summary failure returns no zero, raw upstream error or automatic full read",()=>{
  const ctx=fixture();
  ctx.sidRetailQuery=()=>{throw Error("private upstream details");};
  let full=0;
  ctx.getPiutangPelangganLaporan=()=>{full++;};
  const result=ctx.api.dashboardPiutangSummary();
  assert.equal(result.success,false);
  assert.equal(result.data,undefined);
  assert.doesNotMatch(result.error,/private/);
  assert.equal(full,0);
});
