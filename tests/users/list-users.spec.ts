import { expect, test } from '@playwright/test';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'List Users')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    const query: Record<string, string | number> = {};
    if (row.page !== undefined) query.page = row.page;
    if (row.per_page !== undefined) query.per_page = row.per_page;
    if (row.delay !== undefined) query.delay = row.delay;
    const response = await users.listUsers(query);

    expect(response.status()).toBe(row.expected_status_code);
    if (row.expected_response_body === 'EMPTY') {
      expect(await response.body()).toHaveLength(0);
      return;
    }

    const body = await response.json();
    const expected = JSON.parse(row.expected_response_body);
    if (Object.keys(expected).length === 0) {
      expect(body).toStrictEqual({});
    } else {
      expect(body).toMatchObject(expected);
    }
    if (!response.ok()) return;

    const { page, per_page, total, total_pages, data } = body;
    expect(per_page).toBeGreaterThan(0);
    expect(total_pages).toBe(Math.ceil(total / per_page));
    expect(Array.isArray(data)).toBe(true);
    const remaining = total - (page - 1) * per_page;
    expect(data).toHaveLength(Math.max(0, Math.min(per_page, remaining)));

    for (const user of data) {
      expect(user).toMatchObject({
        id: expect.any(Number),
        email: expect.stringMatching(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
        first_name: expect.stringMatching(/\S/),
        last_name: expect.stringMatching(/\S/),
        avatar: expect.stringMatching(/^https?:\/\//),
      });
    }
  });
}
