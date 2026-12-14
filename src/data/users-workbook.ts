import ExcelJS from 'exceljs';
import { fileURLToPath } from 'node:url';

export const workbook = new ExcelJS.Workbook();
const path = fileURLToPath(new URL('../../test-data/users.xlsx', import.meta.url));
await workbook.xlsx.readFile(path);
