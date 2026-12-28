const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function run(rows, summary) {
  const queries = [];
  const ctx = vm.createContext({
    Logger:{log(){}},
    Utilities:{newBlob:text=>({getBytes:()=>Buffer.from(text)})}
  });
  for(const file of ["Code","Dashboard_Piutang_B6A"])
    vm.runInContext(fs.readFileSync("code/"+file+".gs","utf8"),ctx);
  ctx.sidRetailQuery = sql=>{
    queries.push(sql);
    return {status:"success",data:queries.length===1?summary:rows};
  };
  const result=ctx.diagnoseDashboardPiutangB6A();
  assert.match(queries[0],/COALESCE\(SUM\(piutang\),0\).*COUNT\(\*\).*WHERE piutang > 0 AND pelanggan IS NOT NULL AND TRIM\(pelanggan\) <> ''$/);
  assert.equal(queries.length,2);
  return result;
}
const rows=[["A","100.10"],["A","200.20"],["B","50.00"],["   ","99"],[null,"15"],["C","0"],["D","-5"]]
  .map(([pelanggan,piutang],i)=>({kode:"N"+i,pelanggan,piutang}));
const data=(total_piutang,total_processed_transactions)=>[{total_piutang,total_processed_transactions}];

test("B6A compares with existing report including repeated customers and exclusions",()=>{
  const result=run(rows,data("350.30","3"));
  assert.equal(result.status,"MATCH");
  assert.ok(result.summary.json_bytes<result.full.json_bytes);
  assert.equal(JSON.stringify(result).includes("350.3"),false);
});
test("B6A accepts explicit zero for empty report",()=>{
  assert.equal(run([],data(".00","0")).status,"MATCH");
});
test("B6A detects one cent or one note difference",()=>{
  assert.equal(run(rows,data("350.31","3")).status,"MISMATCH");
  assert.equal(run(rows,data("350.30","4")).status,"MISMATCH");
});
test("B6A rejects missing, malformed or contradictory aggregates",()=>{
  for(const invalid of [[],[{}],[{},{}],data(null,0),data("10abc",1),data("10",0),data(0,1),data(1,1.5)])
    assert.throws(()=>run([],invalid),/stage=summary/);
});
