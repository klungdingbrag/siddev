// D4B.2. No secrets in browser storage. Only a pre-dispatch denial can
// trigger a second request. Never replay a timeout or an ambiguous write.
(() => {
  const services = new Map([
    ["https://script.google.com/macros/s/AKfycbxG1-435536getyWlABjgtLH4v5y4EI1_a2w-SZ1NTNRCogMBF5IANscrNeBgK0sBp6/exec", "SID Retail"],
    ["https://script.google.com/macros/s/AKfycbyaUscsruoi7X_uWF1P1-CIbZ27QFsSajqeFDHwcCAK578WJ32MI30Uujxtj9FYnqFf/exec", "Invoice, Nippon dan Bonus"]
  ]);
  const sessions = new Map();
  const pending = new Map();
  let queue = Promise.resolve();

  function ask(label) {
    return new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.style.cssText = "border:0;border-radius:14px;padding:24px;max-width:min(380px,90vw);color:#192f48";
      dialog.innerHTML = '<form method="dialog" style="display:grid;gap:16px">' +
        '<strong>Akses pemilik · ' + label + '</strong>' +
        '<label>Kunci akses pemilik<input type="password" autocomplete="off" maxlength="128" required style="display:block;width:100%;margin-top:8px;padding:10px;box-sizing:border-box"></label>' +
        '<small>Sesi 10 menit. Jangan gunakan API key SID atau sandi Payroll.</small>' +
        '<div style="display:flex;gap:12px"><button value="ok" style="padding:10px 18px;background:#1557a2;color:white;border:0;border-radius:8px">Masuk</button>' +
        '<button formnovalidate value="cancel">Batal</button></div></form>';
      document.body.append(dialog);
      dialog.onclose = () => {
        const input = dialog.querySelector("input");
        const value = dialog.returnValue === "ok" ? input.value : "";
        input.value = "";
        dialog.remove();
        resolve(value);
      };
      dialog.showModal();
    });
  }

  function login(base, signal) {
    if (!pending.has(base)) {
      const job = queue.then(async () => {
        if (signal.aborted) return;
        const accessKey = await ask(services.get(base));
        if (!accessKey || signal.aborted) return;
        const res = await fetch(base, { method:"POST", cache:"no-store", signal,
          headers:{"Content-Type":"text/plain;charset=utf-8"},
          body:JSON.stringify({action:"ownerLogin", accessKey}) });
        const payload = await res.json();
        if (res.ok && payload.success && payload.data?.ownerSession) {
          sessions.set(base, payload.data.ownerSession);
        }
      }).finally(() => pending.delete(base));
      pending.set(base, job);
      queue = job.catch(() => {});
    }
    return pending.get(base);
  }

  window.ownerFetchD4B = async (url, options) => {
    const target = new URL(url);
    const base = target.origin + target.pathname;
    if (!services.has(base) || target.searchParams.get("action") === "health") {
      return fetch(url, options);
    }
    const send = token => {
      if (!token) return fetch(url, options);
      const payload = options.method === "POST" ? JSON.parse(options.body) : {ownerRead:true};
      return fetch(url, {...options, method:"POST",
        headers:{"Content-Type":"text/plain;charset=utf-8"},
        body:JSON.stringify({...payload,ownerSession:token})});
    };
    const previous = sessions.get(base);
    const response = await send(previous);
    if (!response.ok) return response;
    // Both transports consume text once. Avoid cloning a potentially large PDF.
    const text = await response.text();
    const buffered = {ok:response.ok, status:response.status, url:response.url, text:async () => text};
    if (text.length >= 512) return buffered;
    let denial;
    try { denial = JSON.parse(text); } catch { return buffered; }
    if (denial?.success !== false || denial.code !== "OWNER_REQUIRED") return buffered;
    if (sessions.get(base) === previous) sessions.delete(base);
    if (!sessions.has(base)) await login(base, options.signal);
    return sessions.has(base) && !options.signal.aborted ? send(sessions.get(base)) : buffered;
  };
})();
