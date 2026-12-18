/**
 * Builds CSV text. Lead fields come from scraped pages, so a value that a spreadsheet
 * would run as a formula is prefixed with an apostrophe. Phone numbers are left alone.
 */
export function toCsv(header: string[], rows: (string | null | undefined)[][]) {
  const cell = (value: string | null | undefined) => {
    let v = value ?? "";
    if (/^[=@\t\r]/.test(v) || (/^[+-]/.test(v) && !/^[+-][\d\s().-]*$/.test(v))) v = `'${v}`;
    return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  return [header, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}
