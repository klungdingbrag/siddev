// Dashboard API payload normalization helpers. These functions only transform input values.

function monthLabel(month) {
  return new Intl.DateTimeFormat("id-ID", { month: "long" })
    .format(new Date(2020, month - 1, 1));
}

export function normalizeSalesRows(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const raw = String(row.tanggal || "");
    let label = raw;
    let date = null;

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
      const [day, month, year] = raw.split("/");
      date = new Date(Number(year), Number(month) - 1, Number(day));
      label = `${day}/${month}`;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [year, month, day] = raw.split("-");
      date = new Date(Number(year), Number(month) - 1, Number(day));
      label = `${day}/${month}`;
    }

    return {
      tanggal: raw,
      label,
      date,
      total_omzet: Number(row.total_omzet || 0),
      jumlah_transaksi: Number(row.jumlah_transaksi || 0)
    };
  });
}

export function normalizeProfitRows(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const raw = String(row.bulan || "");
    const [year, month] = raw.split("-");
    return {
      bulan: raw,
      label: year && month ? monthLabel(Number(month)).slice(0, 3) : raw,
      total_laba: Number(row.total_laba || 0)
    };
  });
}

export

export function normalizeProfitDailyRows(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((row) => {
      const rawDate = String(row?.tanggal || "").trim();
      let tanggal = rawDate;

      if (
        rawDate.length === 10 &&
        rawDate.charAt(2) === "/" &&
        rawDate.charAt(5) === "/"
      ) {
        const [day, month, year] = rawDate.split("/");
        tanggal = `${year}-${month}-${day}`;
      } else if (
        rawDate.length >= 10 &&
        rawDate.charAt(4) === "-" &&
        rawDate.charAt(7) === "-"
      ) {
        tanggal = rawDate.slice(0, 10);
      }

      const totalLaba = Number(String(row?.total_laba ?? 0).replace(/,/g, ""));
      return {
        tanggal,
        total_laba: Number.isFinite(totalLaba) ? totalLaba : 0
      };
    })
    .filter((row) =>
      row.tanggal.length === 10 &&
      row.tanggal.charAt(4) === "-" &&
      row.tanggal.charAt(7) === "-"
    );
}

export function extractPiutangTotal(result) {
  const data = result;
  if (!data) return null;

  const candidates = [
    data.total_piutang,
    data.summary?.total_piutang,
    data.totalOutstanding,
    data.total_outstanding
  ];

  for (const value of candidates) {
    if (value !== undefined && value !== null && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }

  return null;
}
