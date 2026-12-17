import ExcelJS from 'exceljs';
import { fileURLToPath } from 'node:url';

export async function readExcelFile(fileName: string, sheetName: string) {
  const path = fileURLToPath(new URL(`../../test-data/${fileName}`, import.meta.url));
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);

  const sheet = workbook.getWorksheet(sheetName);
  if (!sheet) throw new Error(`Missing worksheet "${sheetName}" in "${fileName}".`);

  const headers = sheet.getRow(1);
  const rows: Record<string, any>[] = [];
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    const data: Record<string, any> = {};
    headers.eachCell((header, column) => {
      const value = row.getCell(column).value;
      if (value === null) return;
      if (
        header.text.toLowerCase() === 'headers' &&
        typeof value === 'string' &&
        value.trim().startsWith('{')
      ) {
        data[header.text] = JSON.parse(value);
      } else if (typeof value === 'string' && value.startsWith('<json>')) {
        data[header.text] = JSON.parse(value.slice(6));
      } else {
        data[header.text] = value === '<empty>' ? '' : value === '<null>' ? null : value;
      }
    });
    rows.push(data);
  });
  return rows;
}
