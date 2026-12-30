// node tests/d4b-sid.cjs — hanya data tiruan, tanpa jaringan.
const fs = require('node:fs');
const source = ['Code','Piutang_Pdf_Job_V1','SidRetail_Api_Compatibility_Diagnostic_V1']
  .map(name => fs.readFileSync('code/' + name + '.gs','utf8')).join('\n');
function check(ok, label) { if (!ok) throw Error(label); }
const logs = [];
const logger = {log: (...args)=>logs.push(args), error: (...args)=>logs.push(args)};
let respond, calls = 0;
const mock = {
  PropertiesService: {getScriptProperties:()=>({getProperty:()=>null})},
  Logger: logger, console: logger,
  UrlFetchApp: {fetch(url, opts) {
    calls++;
    check(url.includes('FAKE_KEY/') && opts.method === 'get' && opts.muteHttpExceptions && opts.followRedirects,'request');
    return respond(url);
  }},
  ContentService: {MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType:()=>JSON.parse(s)})},
  Utilities: {sleep(){},newBlob:()=>({getDataAsString:()=> 'SECRET_CUSTOMER %%EOF'})}
};
const api = new Function(...Object.keys(mock), source + `
  getApiKey = ()=>'FAKE_KEY';
  generateTrxCode = ()=>'1234567890';
  return {
    request: () => apiV1Handle_({parameter:{action:'test'}},'GET'),
    dispatch: fn => {apiV1Dispatch_ = fn},
    fetch: () => sidRetailQuery('SELECT SECRET_CUSTOMER'),
    diagnostic: runSidRetailApiCompatibilityDiagnosticV1,
    inspect: () => inspectPdfBytes_([1], 'SECRET_CUSTOMER')
  };`)(...Object.values(mock));
const reply = (status,body)=>()=>({getResponseCode:()=>status,getContentText:()=>body});
function clean(value) {
  check(!/SECRET_CUSTOMER|FAKE_KEY|SELECT|https?:|PRIVATE_SQL/.test(JSON.stringify([logs,value])), 'paparan');
}
api.dispatch(api.fetch);
for (const [fn,expected] of [
  [url=>{throw Error('Timeout: '+url)},'Timeout'],
  [reply(504,'SECRET_CUSTOMER'),'504'],
  [reply(200,'{"SECRET_CUSTOMER":'),'Response SID Retail bukan JSON valid'],
  [reply(200,'{"status":"error","result":"server offline"}'),'server offline'],
  [reply(200,'{"status":"SECRET_CUSTOMER","message":"PRIVATE_SQL"}'),'API ERROR'],
  [reply(200,''),'tidak memberikan response']
]) {
  respond=fn;
  const out=api.request();
  check(out.success===false && out.error.includes(expected) && out.error.includes('1234567890'),expected);
  clean(out);
}
check(calls===6 && JSON.stringify(logs).includes('ELAPSED_MS='),'durasi dan jumlah request');
respond=reply(200,'{"status":"success","data":[{"kode":"SECRET_CUSTOMER"}]}');
check(api.request().data.data[0].kode==='SECRET_CUSTOMER','kontrak sukses');
api.inspect();
respond=url=>{throw Error('Timeout: '+url)};
clean(api.diagnostic());

// Jalankan kedua doPost di proyek terpisah, tanpa akun, jaringan atau Spreadsheet.
function service(path, setup) {
  return new Function('PropertiesService','ContentService', fs.readFileSync(path,'utf8') + '\n' + setup + '\nreturn doPost;')(mock.PropertiesService,mock.ContentService);
}
const post=(fn,body)=>fn({postData:{contents:JSON.stringify(body)}});
const invoice=service('code-invoice/Code.gs',`
  saveBonusPayment=()=>{throw Error("PRIVATE_SQL SECRET_CUSTOMER")};
`);
const invalid=post(invoice,{action:'saveBonusPaymentChecked'});
check(!invalid.success && invalid.message.includes('wajib diisi'),'validasi operasi');
const failed=post(invoice,{action:'saveBonusPaymentChecked',operationId:'x'});
check(!failed.success && failed.message,'gagal bayar');
clean(failed);
clean(post(invoice,{action:'SECRET_CUSTOMER'}));
const payroll=service('code-payroll/Code.gs',`
  payrollRequireSession_=()=>({});
  payrollDispatch_=()=>{throw Error('PRIVATE_SQL SECRET_CUSTOMER')};
`);
const denied=post(payroll,{action:'recordPayment'});
check(!denied.success && denied.code==='PAYROLL_REQUEST_FAILED','gagal payroll');
clean(denied);
check(post(payroll,{}).code==='ACTION_REQUIRED','validasi payroll');
