// Only the active service is polled. Each service has at most one running check.
function target(hash) {
  if (hash === "#payroll") return ["Payroll", "payroll"];
  if (hash === "#invoice") return ["Invoice", "storageReady"];
  if (hash === "#price-list-nippon") return ["Invoice", "priceListReady"];
  if (hash === "#bonus-tukang") return ["Invoice", "bonusTukangReady"];
  return ["SID", "sid"];
}

function describe(service, key, data) {
  if (service === "SID") {
    if (data?.server === "offline") return "offline";
    return data?.status === "ok" && data.server === "online" ? "online" : "respons tidak valid";
  }
  const expected = service === "Payroll" ? "payroll-api" : "invoice-storage";
  if (data?.status !== "ok" || data.service !== expected) return "respons tidak valid";
  if (service === "Invoice" && data[key] !== true) return "belum siap";
  return "online";
}

function failure(service, error) {
  const message = String(error?.message || "");
  if (service === "SID" && /server offline/i.test(message)) return "offline";
  if (error?.name === "AbortError" || /timeout|batas waktu/i.test(message)) return "waktu habis";
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(message)) return "gagal terhubung";
  return "gagal diperiksa";
}

export function monitorServices(checks, display, reconnect) {
  const running = new Map();
  let service, key, timer, revision = 0, delay = 30000;
  const hidden = () => document.visibilityState === "hidden";

  function refresh() {
    window.clearTimeout(timer);
    const id = ++revision;
    if (hidden()) return;
    if (navigator.onLine === false) {
      display(service + " · jaringan terputus", "error", key);
      return;
    }
    display(service + " · memeriksa…", "checking");
    const name = service;
    const previous = running.get(name);
    if (previous) {
      // A check invalidated by navigation or loss of connectivity cannot publish its result.
      previous.then(() => { if (id === revision) refresh(); });
      return;
    }
    const task = Promise.resolve().then(() => checks[name]())
      .then(data => describe(name, key, data))
      .catch(error => failure(name, error))
      .then(label => {
        running.delete(name);
        if (id !== revision || hidden()) return;
        const ok = label === "online";
        display(name + " · " + label, ok ? "online" : "error", key);
        delay = ok ? 30000 : Math.min(delay * 2, 300000);
        timer = window.setTimeout(refresh, delay);
      });
    running.set(name, task);
  }

  function retry() {
    if (!hidden() && !running.has(service)) {
      delay = 30000;
      refresh();
    }
  }
  reconnect?.addEventListener("click", retry);
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("offline", refresh);
  window.addEventListener("online", refresh);
  return hash => {
    const [next, field] = target(hash);
    if (service === next && key === field) return;
    service = next;
    key = field;
    delay = 30000;
    refresh();
  };
}
