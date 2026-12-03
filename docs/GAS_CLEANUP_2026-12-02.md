# GAS Source Cleanup — 2026-12-02

Branch: `ui/ux-polish-v3`

## Audit input

The uploaded archive contained ten `.gs` source files. The user clarified that `.clasp.json` and `appsscript.json` were the other two project files and were intentionally not included. Those JSON files are configuration, not GAS source modules, and were not changed.

The archive's `Customer_Savings_Pdf_V1.gs` predates the latest branch adjustment to the history-table time column. The consolidated customer module uses the current branch version (64 px, no-wrap time column).

## Consolidated source layout

The ten GAS source files are consolidated into six modules:

| GAS source file | Contents |
|---|---|
| `Code.gs` | Existing API gateway, dispatcher, core receivables/PDF helpers |
| `Customer_API_V1.gs` | Customer APIs, tabungan balance helper, tabungan-history PDF |
| `Dashboard_Analytics_V1.gs` | Dashboard analytics |
| `Piutang_Pdf_Job_V1.gs` | Active staged Piutang PDF job plus the retained manual diagnostic for customer 2607024 |
| `Supplier_Hutang_API_V1.gs` | Supplier debt APIs plus supplier PDF actions |
| `SidRetail_Api_Compatibility_Diagnostic_V1.gs` | Manual read-only SID Retail contract diagnostic |

The following standalone files were merged into the modules above and removed from the active `code/` source list:

- `Production_Tabungan_V1.gs` → `Customer_API_V1.gs`
- `Customer_Savings_Pdf_V1.gs` → `Customer_API_V1.gs`
- `PdfPiutangDiagnostic_2607024.gs` → `Piutang_Pdf_Job_V1.gs`
- `Supplier_Hutang_PDF_V1.gs` → `Supplier_Hutang_API_V1.gs`

## Behavior and deployment

This is a source-file consolidation. Function names and function bodies were retained when moving them; dispatcher actions and SID Retail SQL contracts were not intentionally changed. The old Piutang diagnostic remains callable by its existing function name.

No live Apps Script project or deployment was modified by this GitHub cleanup. Before syncing, keep a backup of the current GAS project. Replace the four merged destination files from this branch, verify the six-file list, then remove the four standalone originals from the GAS editor. Keep `.clasp.json` and `appsscript.json` unchanged. Save and create a new deployment version only after reviewing the synchronized source.

This audit was static. It does not certify a runtime deployment or generated PDFs.

## Runtime status — 2026-12-02

The user reports that after redeploying GAS, all pages opened normally. A separate read-only desktop smoke check was performed against `https://admin.tbnusantara.com` on 2026-12-02:

- Dashboard loaded sales, transaction, profit, and receivables figures.
- Pelanggan loaded 272 records and its customer detail opened. Initial list load took about 27 seconds.
- Tabungan Pelanggan loaded 43 records; a savings-history dialog loaded 8 transactions in about 15 seconds.
- Hutang Supplier loaded 78 suppliers and 302 outstanding notes; a supplier detail opened in about 13 seconds.
- Invoice form and stored-draft list opened. No invoice was saved and no PDF was generated.
- Price List Nippon Paint loaded 29 products. The manual color HPP calculation updated locally from Rp 180.933 + Rp 5.000 to Rp 185.933.
- Bonus Tukang loaded the 2027 period and 20 active entries; a detail dialog opened.
- Kalkulator Pajak produced the expected local calculation for Rp 111.000: DPP Rp 100.000, PPN Rp 11.000, DPP Nilai Lain Rp 91.666,67; with PPh 1,5%, net payable Rp 109.500 and the separate amount after removing PPN and PPh Rp 98.500.
- Data Barang displayed its existing “modul belum diaktifkan” state.

**Open observation:** during this same desktop check, the Piutang page remained in its loading state and then showed `API "piutang" gagal: timeout setelah 45 detik`. Its totals were zero after the timeout. The page also displayed the old loading label “Development backend”. No browser console error/warning was recorded, but the in-app API timeout is a real runtime failure and means this check cannot certify every page as healthy. Retest Piutang after server load settles before treating the issue as resolved.

This was a read-only smoke check, not exhaustive function-by-function certification. No invoice, bonus payment, supplier payment, WhatsApp message, or production PDF was created. The runtime results above describe the checked session; the user's report of normal behavior after redeployment is recorded separately and should be rechecked against the intermittent Piutang timeout.

## Piutang follow-up — 2026-12-02

The user confirmed that the Piutang timeout happens intermittently. A subsequent manual refresh in the desktop session reproduced the same `API "piutang" gagal: timeout setelah 45 detik` result.

Source inspection on `ui/ux-polish-v3` confirms:

- The browser requests action `piutang`; `assets/js/api/client.js` applies a 45-second deadline to that action.
- The GAS handler `getPiutangPelangganLaporan()` builds the report by fetching outstanding sales in keyset batches of 2,000 rows, with retries and a 150 ms delay between batches.
- A browser timeout alone cannot establish whether GAS timed out, SID Retail was slow, or the browser deadline expired while GAS continued running. No code or deployment change was made in response to this observation.

For the next occurrence, correlate the browser timestamp with the GAS execution log for action `piutang`; record the last completed `BATCH n: rows`, each `SID RETAIL REQUEST` duration, retries, and `TOTAL WAKTU LAPORAN`. This will show whether time is spent in SID Retail calls or in the report logic. Avoid repeated manual refreshes while one attempt is still running, since each refresh starts another full report request.

## Pre-cleanup vs post-cleanup Piutang comparison — 2026-12-02

Compared the user's pre-cleanup archive (`admin2/ux-polish-v3.zip`) with the deployed post-cleanup archive (`admin3/ux-polish-v3.zip`):

- `Code.gs` is byte-for-byte identical in both archives (SHA-256 `e4b9f2eddbed6a4a6c9d09a9c47cef3276e9716c890b629de46570078836d834`). This includes the `piutang` dispatcher, `getPiutangPelangganLaporan()`, `fetchOutstandingSalesInBatches()`, and their shared SID Retail request helpers.
- `Dashboard_Analytics_V1.gs` and `SidRetail_Api_Compatibility_Diagnostic_V1.gs` are also byte-for-byte identical.
- Across all GAS files, the pre-cleanup archive has 140 function declarations and the post-cleanup archive has the same 140 unique function names. No function was removed, added, or duplicated.

**Conclusion:** the file consolidation did not change the Piutang report implementation or its request path. The 45-second browser deadline and 2,000-row keyset batches were already present in the compared sources. The intermittent timeout is therefore not explained by a significant Piutang code difference introduced by cleanup. No production code was changed. The GAS execution log from a timed-out attempt is still needed to identify which batch/SID Retail call is slow.

## Piutang GAS diagnostic result — 2026-12-02 20:57–21:00 WIB

A manual read-only run of `getPiutangPelangganLaporan()` completed in `139.322 s` and processed the complete report:

- Batch 1, 2,000 rows: first SID Retail request returned HTTP 504 after about 62 seconds; the retry returned HTTP 200 after about 43 seconds.
- Batch 2, 502 rows: SID Retail returned HTTP 200 after about 32 seconds.
- Final result: 2,502 outstanding transactions, 272 customers, total outstanding Rp 2.271.496.928, unclassified Rp 0.

This confirms that the GAS report can complete, while SID Retail response latency and one HTTP 504 make the synchronous report much longer than the browser's 45-second `piutang` deadline. It also confirms this incident is not explained by the GAS file cleanup: the same report source was present before and after consolidation. The separate 30-second desktop error still needs its exact action identified; this log specifically documents the `piutang` report run.

No production logic was changed. A timeout increase could let this observed 139-second run return, but would leave users waiting over two minutes and may still fail during longer outages. A more durable option is to request/aggregate the report in bounded stages with visible progress and retain the last successful client cache; choose the batch size from current SID Retail timings before changing the contract.

## Next diagnostic step: compare 500-row and 1,000-row reads

Added the standalone manual function `diagnosePiutangBatchLatencyV1()` to `code/Code.gs` on this branch. It issues only two read-only SELECT queries against the first outstanding-sales page: one with LIMIT 500 and one with LIMIT 1000. Each is attempted once, without retry, to avoid adding retry traffic. It logs the HTTP result, row count, and elapsed milliseconds for each size.

This function is not connected to `doGet`, does not alter the production `piutang` action, and writes no data. Run it once from the Apps Script editor while no other Piutang diagnostic is running. Its result will determine which page size to use when designing the staged read path. This is a diagnostic source addition only; it must be copied to the GAS project before the user can run it.

Commit: `7fca977851cfaad85f0ae84af7f05862c0841e97`.


## Piutang staged loading implementation — 2026-12-03

Based on the one-shot diagnostic, the Piutang page now uses the existing `piutangPage` read-only GAS action in sequential keyset pages of 1,000 sale rows. The UI shows which batch is running and how many transaction rows have been read. Customer aging summaries are merged in memory, and the page updates its table and session cache only after the final page succeeds. If a request fails, a previously loaded table/cache remains available; an incomplete run is never written to cache.

The page endpoint has a 35-second browser deadline and does not use the generic automatic retry for HTTP/network failures. This bounds one attempt and prevents an implicit second long-running SID Retail query. The existing `piutang` report action remains in GAS for compatibility, but the Piutang screen now uses `piutangPage`. No write query or SID Retail mutation was added.

### Sync and deployment

1. In Apps Script, update `Code.gs` from this branch so the dispatcher and `getPiutangPelangganPageV1_` helpers are present. Save and deploy a new Web App version.
2. Publish the current frontend files from this branch, including `assets/js/pages/piutang.js`, `assets/js/api/endpoints.js`, and `assets/js/api/client.js`.
3. Open Piutang and refresh. Confirm the log/network shows sequential `piutangPage` requests with cursors and a completed customer list. If a page exceeds 35 seconds or returns an error, the old cached list remains; use the GAS execution log to identify the slow cursor/query before retrying.

### Validation boundary

Static source checks confirmed the new UI calls `piutangPage` instead of `piutang`, request timeout/retry behavior is scoped to this action, and the old GAS action is still present. The live deployment has not been updated by this GitHub commit, and no live browser verification has yet been performed. Diagnostic timing previously observed 500 rows in 1.798 s and 1,000 rows in 2.338 s; production latency can still vary.

Static syntax validation completed on 2026-12-03 for `code/Code.gs`, `assets/js/pages/piutang.js`, `assets/js/api/endpoints.js`, `assets/js/api/client.js`, and `assets/js/app.js`; all parsed successfully. This does not replace the post-deployment runtime check.

## Piutang cache return behavior — 2026-12-03

Piutang and Hutang Supplier both use a 2-minute fresh-cache window. On a return with a fresh cache, Piutang renders it immediately and skips the API request. Once it is older than 2 minutes, Piutang renders the last successful data first and refreshes in the background. Updated the stale-cache indicator so the table remains visible and the Refresh button shows that update is in progress; first load without cache still shows batch progress. Cache duration remains unchanged to preserve financial-data freshness.

The Piutang heading now displays the last successful data update timestamp in Asia/Jakarta time. During refresh it shows the in-progress state alongside the last successful timestamp; after success the timestamp advances, and on failure it returns to the prior successful time. This is frontend-only and requires no GAS redeployment.
