const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), vm = require("node:vm");

function fixture(count=1){
  const rows = Array.from({length:count},(_,i)=>({kode_transaksi:"N-"+i,pelanggan:"P1",tanggal:"2026-01-10",jumlah:2000000,piutang:1760000}));
  let html="";
  const api = vm.createContext({
    Utilities:{formatDate:()=>"12/01/2026",base64Encode:()=>"JVBERg=="},
    MimeType:{PDF:"application/pdf"},
    PropertiesService:{getScriptProperties:()=>({getProperty:()=>null})},
    ContentService:{MimeType:{JSON:"json"},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
    HtmlService:{createHtmlOutput(s){html=s;return {setWidth(){return this},setHeight(){return this},getBlob(){return this},getAs(){return this},getBytes(){return [37,80,68,70]}}}},
    console:{error(){}}
  });
  vm.runInContext(fs.readFileSync("code/Code.gs","utf8"),api);
  api.getPiutangPdfLogoDataUri_=()=>"";
  api.getDetailPiutangPelanggan=()=>({nama_pelanggan:"Toko & Mitra",alamat:"Kebumen",data:rows});
  api.sidRetailQuery=()=>({status:"success",data:[{kode:"P1",saldo_tabungan:".00"}]});
  const body={savings:0,applySavings:false,action:"pdfKonfirmasiPiutang",kode_pelanggan:"P1",date:"2026-01-12",shop:"",agent:false,signer:"Toko & Mitra",notes:rows.map(n=>[n.kode_transaksi,n.tanggal,n.jumlah,n.piutang])};
  const send=()=>api.doPost({postData:{contents:JSON.stringify(body)}});
  return {api,body,send,html:()=>html};
}
test("direct confirmation and terbilang",()=>{
  const {api,body,send,html}=fixture();
  assert.equal(api.doGet({parameter:body}).success,false);
  assert.equal(send().data.filename,"Konfirmasi_Piutang_P1_20260112.pdf");
  assert.match(html(),/Satu juta tujuh ratus enam puluh ribu rupiah/);
  assert.match(html(),/Toko &amp; Mitra/);
  assert.equal(api.konfirmasiTerbilang_(2374760928),"dua miliar tiga ratus tujuh puluh empat juta tujuh ratus enam puluh ribu sembilan ratus dua puluh delapan");
  assert.equal(api.konfirmasiTerbilang_(1111),"seribu seratus sebelas");
});
test("120 notes, one signature block, escaped representative, independent identity",()=>{
  const {body,send,html}=fixture(120);
  Object.assign(body,{agent:true,role:"<Admin>",signer:"A & B",shop:"Petugas"});
  assert.equal(send().success,true);
  assert.equal(html().match(/METERAI<br>/g).length,1);
  assert.equal(html().match(/>N-\d+</g).length,120);
  for(const value of ["Toko &amp; Mitra","A &amp; B","Petugas","&lt;Admin&gt;"])assert.ok(html().includes(value));
});
test("reject stale amounts, invalid dates, missing role and incomplete notes",()=>{
  for(const patch of [{notes:[["N-0","2026-01-10",2000000,1]]},{date:"2026-02-29"},{agent:true},{signer:" "}]){
    const {body,send,html}=fixture();
    Object.assign(body,patch);
    assert.equal(send().success,false);
    assert.equal(html(),"");
  }
  for(const count of [0,500])assert.equal(fixture(count).send().success,false);
});

for (const [saved,apply,due,left,words] of [
  [0,false,1760000,0,"Satu juta tujuh ratus enam puluh ribu"],
  [760000,true,1000000,0,"Satu juta"],
  [1760000,true,0,0,"Nol"],
  [2500000,true,0,740000,"Nol"],
  [2500000,false,1760000,0,"Satu juta tujuh ratus enam puluh ribu"]
]) test("savings "+saved+" applied="+apply,()=>{
  const {api,body,send,html}=fixture();
  body.savings=saved;body.applySavings=apply;
  api.sidRetailQuery=sql=>{
    assert.match(sql,/^SELECT kode,saldo_tabungan FROM pelanggan/);
    return {status:"success",data:[{kode:"P1",saldo_tabungan:saved+".00"}]};
  };
  assert.equal(send().data.confirmation_version,2);
  assert.ok(html().includes("SISA KURANG BAYAR</td><td>Rp"+due.toLocaleString("id-ID")+"<"));
  assert.ok(html().includes(words+" rupiah."));
  const summary=html().split('<table class="summary">')[1].split('</table>')[0];
  const label=apply?"Dikurangi Saldo Tabungan":saved?"Saldo Tabungan (tidak digunakan)":"Saldo Tabungan";
  const amount=apply?Math.min(1760000,saved):saved;
  assert.ok(summary.includes(label+"</td><td>Rp"+amount.toLocaleString("id-ID")+"<"));
  assert.equal((summary.match(/<tr/g)||[]).length,left?4:3);
  if(left)assert.ok(summary.indexOf("Sisa Saldo Tabungan")>summary.indexOf("SISA KURANG BAYAR"));
  assert.equal(html().includes("menyetujui penggunaan tabungan sebesar"),apply);
  assert.equal(html().includes("Sisa Saldo Tabungan"),!!left);
  if(left)assert.ok(html().includes("Rp740.000"));
});
test("stale, missing, negative or malformed savings block export",()=>{
  for(const raw of [null,undefined,"","bad",-1,200,"1.5"]){
    const {api,send,html}=fixture();
    api.sidRetailQuery=()=>({status:"success",data:[{kode:"P1",saldo_tabungan:raw}]});
    assert.equal(send().success,false);
    assert.equal(html(),"");
  }
});

test("identitas lanjutan, paraf sebelum tanda tangan, dan nominal contoh",()=>{
  for (const [count,total,paid,savings,due] of [[4,728000,0,0,"728.000"],[55,65019000,679000,34500000,"29.840.000"]]) {
    const {api,body,send,html}=fixture(count);
    const rows=Array.from({length:count},(_,i)=>{
      const jumlah=i ? 10000 : total-(count-1)*10000;
      return {kode_transaksi:"N"+i,tanggal:"2026-01-01",pelanggan:"P1",jumlah,piutang:jumlah-(i?0:paid)};
    });
    api.getDetailPiutangPelanggan=()=>({nama_pelanggan:"A < B",data:rows});
    api.sidRetailQuery=()=>({status:"success",data:[{kode:"P1",saldo_tabungan:savings}]});
    Object.assign(body,{savings,applySavings:savings>0,notes:rows.map(n=>[n.kode_transaksi,n.tanggal,n.jumlah,n.piutang])});
    assert.equal(send().success,true);
    const out=html();
    const pages=out.split(/<div class="sheet(?: with-initials)?">/).slice(1);
    assert.equal(pages.length,count===4?1:3);
    assert.doesNotMatch(out,/position:running|content:element/);
    pages.forEach((p,i)=>{
      assert.equal(p.includes('class="continuation"'),i>0);
      if(i)assert.match(p,/^<div class="continuation">.*A &lt; B.*P1/);
      assert.equal(p.includes("Paraf Pelanggan"),i<pages.length-1);
      assert.equal(p.includes('class="sign"'),i===pages.length-1);
      assert.equal(p.includes('<h1>'),i===0);
    });
    assert.equal((out.match(/TOTAL · /g)||[]).length,1);
    assert.match(out,/\.items th\{background:#fff;color:#000;font-weight:700/);
    assert.ok(out.includes("SISA KURANG BAYAR</td><td>Rp"+due+"<"));
  }
});

test("pagination boundaries preserve note order and last-page signature",()=>{
  for(const n of [1,6,7,23,24,25,54,55,56,120,499]){
    const {send,html}=fixture(n);
    assert.equal(send().success,true);
    const out=html();
    assert.deepEqual([...out.matchAll(/>N-(\d+)</g)].map(m=>Number(m[1])),Array.from({length:n},(_,i)=>i));
    const pages=out.split(/<div class="sheet(?: with-initials)?">/).slice(1);
    assert.equal((out.match(/class="sign"/g)||[]).length,1);
    assert.equal((out.match(/class="initials"/g)||[]).length,pages.length-1);
    assert.equal((out.match(/class="continuation"/g)||[]).length,pages.length-1);
    assert.equal((out.match(/TOTAL · /g)||[]).length,1);
    assert.ok(pages.at(-1).includes('class="closing"'));
  }
});

test("popup: satu baris tabungan, pilihan dan sisa mengikuti checkbox",()=>{
  const source=fs.readFileSync("assets/js/pages/piutang/confirmation.js","utf8");
  for(const saved of [0,760000,1760000,2500000]){
    const fields={customer:{},date:{},agent:{},applySavings:{}};
    const nodes={form:{elements:fields}};
    const box={setAttribute(){},showModal(){},querySelector(k){return nodes[k]??={}}};
    const ctx=vm.createContext({document:{getElementById:()=>null,createElement:()=>box,body:{append(){}}}});
    vm.runInContext(source.replace("export function","function"),ctx);
    ctx.openConfirmation(null,{nama_pelanggan:"A",kode_pelanggan:"P1",data:[{piutang:1760000}]},saved,()=>{});
    const toggle=fields.applySavings;
    assert.equal(toggle.disabled,saved===0);
    assert.equal(toggle.checked,saved>0);
    assert.ok(!box.innerHTML.includes("cf-used"));
    for(const checked of saved?[true,false,true]:[false]){
      toggle.checked=checked;
      toggle.onchange();
      const used=checked?Math.min(saved,1760000):0;
      assert.equal(nodes["#cf-label"].textContent,checked?"Dikurangi Saldo Tabungan":saved?"Saldo Tabungan (tidak digunakan)":"Saldo Tabungan");
      assert.equal(nodes["#cf-saved"].textContent,"Rp"+(used||saved).toLocaleString("id-ID"));
      assert.equal(nodes["#cf-due"].textContent,"Rp"+(1760000-used).toLocaleString("id-ID"));
      assert.equal(nodes["#cf-left-row"].hidden,!checked||saved<=1760000);
      if(!nodes["#cf-left-row"].hidden)assert.equal(nodes["#cf-left"].textContent,"Rp740.000");
    }
  }
});
