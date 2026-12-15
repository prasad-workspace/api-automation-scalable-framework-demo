import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { expectStatus, expectUserProfile } from '../../src/assertions/common.assertions.js';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'List Users')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    if (row.filter_role === null || row.filter_role === undefined) {
      const created = await users.createUser({
        name: 'List Setup User',
        email: `list-${randomUUID()}@example.test`,
      });
      expect(created.status()).toBe(201);
    }

    const query = row.filter_role ? { role: String(row.filter_role) } : {};
    const response = await users.listUsers(query);
    expectStatus(response, row.expected_status_code);
    const body = await response.json();
    const expected = JSON.parse(String(row.expected_response_body));
    if (Object.keys(expected).length) expect(body).toMatchObject(expected);

    if (response.ok()) {
      expect(Array.isArray(body.data)).toBe(true);
      for (const user of body.data) {
        expectUserProfile(user);
        if (row.filter_role) expect(user.role).toBe(row.filter_role);
      }
    } else {
      expect(body.error.code).toBe('VALIDATION_ERROR');
    }
  });
}
