import Papa from "papaparse";

export function toCsv(fields: string[], data: unknown[][]) {
  return Papa.unparse({ fields, data }, { escapeFormulae: true });
}

export function downloadCsv(filename: string, csv: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
