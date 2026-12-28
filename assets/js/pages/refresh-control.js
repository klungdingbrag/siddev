// Static markup only. Each page owns its request, cache and completion guards.
export const refreshMarkup = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg><span>Refresh</span>';

export function setRefreshBusy(button, busy) {
  if (!button) return;
  button.disabled = busy;
  button.classList.toggle("ui-busy", busy);
  button.setAttribute("aria-busy", String(busy));
  button.setAttribute("aria-label", busy ? "Memuat…" : "Refresh");
  if (busy) button.textContent = "Memuat…";
  else button.innerHTML = refreshMarkup;
}
