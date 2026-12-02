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
