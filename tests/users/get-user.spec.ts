import { expect, test } from '@playwright/test';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'Get User')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    const response = await users.getUser(row.user_id);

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

    expect(body.data).toMatchObject({
      id: expect.any(Number),
      email: expect.stringMatching(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
      first_name: expect.stringMatching(/\S/),
      last_name: expect.stringMatching(/\S/),
      avatar: expect.stringMatching(/^https?:\/\//),
    });
  });
}
