import { expect, test } from '@playwright/test';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'Update User')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    const payload = { name: row.name, job: row.job };
    const response = await users.updateUser(row.user_id, payload);

    expect(response.status()).toBe(row.expected_status_code);
    if (row.expected_response_body === 'EMPTY') {
      expect(await response.body()).toHaveLength(0);
      return;
    }

    const body = await response.json();
    const expected = JSON.parse(row.expected_response_body);
    if (response.ok()) {
      // Compare only the echoed request fields, including intentional omissions.
      const echoed = { name: body.name, job: body.job };
      expect(echoed).toEqual(expected);
    } else if (Object.keys(expected).length === 0) {
      expect(body).toStrictEqual({});
    } else {
      expect(body).toMatchObject(expected);
    }
    if (!response.ok()) return;

    expect(body.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/);
    expect(Date.parse(body.updatedAt)).not.toBeNaN();
  });
}
