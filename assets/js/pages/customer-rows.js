// Satu kontrak untuk respons API dan cache bersama Pelanggan/Tabungan.
const isAmount = value =>
  (typeof value === "number" && Number.isFinite(value)) ||
  (typeof value === "string" && /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value.trim()) &&
    Number.isFinite(Number(value)));

function validCustomer(row) {
  const code = row?.kode_pelanggan ?? row?.kode ?? row?.kd_pelanggan;
  return ((typeof code === "string" && code.trim() !== "") || Number.isFinite(code)) &&
    isAmount(row.saldo_tabungan) && isAmount(row.saldo_piutang);
}

export function customerRows(result) {
  const nested = result?.data;
  if ([result, nested].some(value => value?.success === false || value?.status === "error")) return null;

  const lists = [
    result, result?.rows, result?.customers, result?.pelanggan, nested,
    nested?.rows, nested?.customers, nested?.pelanggan
  ].filter(Array.isArray);
  const rows = lists[0];
  if (!rows || !rows.every(validCustomer)) return null;
  // Tolak dua daftar berbeda agar kedua halaman tidak memilih sumber yang berbeda.
  if (lists.some(list => list !== rows && JSON.stringify(list) !== JSON.stringify(rows))) return null;
  for (const source of [result, nested]) {
    const total = source?.pagination?.total;
    if (total !== undefined && (!isAmount(total) || Number(total) !== rows.length)) return null;
  }
  return rows;
}
