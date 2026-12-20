const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function csvText(value) {
  return {
    __csvRawText: true,
    value: value === null || value === undefined ? "" : String(value),
  };
}

export function formatCsvFullDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return csvText(`${day}-${month}-${year}`);
}

export function slugifyFilenamePart(value, fallback = "store") {
  const slug = String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || fallback;
}

function escapeCsvCell(value) {
  if (value && typeof value === "object" && value.__csvRawText) {
    const safe = String(value.value).replace(/"/g, '""');
    return `"=""${safe}"""`;
  }
  let str = value === null || value === undefined ? "" : String(value);
  if (FORMULA_PREFIX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv({ filename, headers, rows }) {
  const headerLine = headers.map(escapeCsvCell).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(","));
  const csvContent = `\uFEFF${[headerLine, ...dataLines].join("\r\n")}`;

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
