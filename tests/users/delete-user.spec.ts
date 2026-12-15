import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { expectStatus } from '../../src/assertions/common.assertions.js';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'Delete User')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    let id = String(row.user_id);
    if (id === '<created>') {
      const created = await users.createUser({
        name: 'Delete Setup User',
        email: `delete-${randomUUID()}@example.test`,
      });
      expect(created.status()).toBe(201);
      id = (await created.json()).data.id;
    }

    const response = await users.deleteUser(id);
    expectStatus(response, row.expected_status_code);
    if (row.expected_response_body === 'EMPTY') {
      expect(await response.body()).toHaveLength(0);
    } else {
      expect(await response.json()).toMatchObject(
        JSON.parse(String(row.expected_response_body)),
      );
    }
  });
}
