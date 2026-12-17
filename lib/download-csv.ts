import Papa from "papaparse";

export function exportTableCsv<T>(
  filename: string,
  columns: readonly { key: keyof T; label: string }[],
  rows: readonly T[],
) {
  const csv = Papa.unparse(
    {
      fields: columns.map(column => column.label),
      data: rows.map(row => columns.map(column => row[column.key])),
    },
    { escapeFormulae: true },
  );
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
