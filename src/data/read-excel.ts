import type { Workbook } from 'exceljs';

export function readExcel(workbook: Workbook, sheetName: string) {
  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) throw new Error(`Missing sheet "${sheetName}"`);

  const headers = sheet.getRow(1);
  const rows: Record<string, any>[] = [];
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    const data: Record<string, any> = {};
    headers.eachCell((header, column) => {
      const value = row.getCell(column).value;
      if (value === null) return;
      if (typeof value === 'string' && value.startsWith('<json>')) {
        data[header.text] = JSON.parse(value.slice(6));
      } else {
        data[header.text] = value === '<empty>' ? '' : value === '<null>' ? null : value;
      }
    });
    rows.push(data);
  });
  return rows;
}
