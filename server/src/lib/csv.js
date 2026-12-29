const cell = (value) => {
  let text = value instanceof Date ? value.toISOString() : String(value ?? "")
  if (/^[=+\-@\t\r]/.test(text) && Number.isNaN(Number(text))) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export const toCsv = (columns, rows) =>
  [columns.map(([label]) => cell(label)), ...rows.map((row) => columns.map(([, pick]) => cell(pick(row))))]
    .map((line) => line.join(","))
    .join("\r\n")
