import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { expectStatus, expectUserProfile } from '../../src/assertions/common.assertions.js';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'Get User')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    let id = String(row.user_id);
    if (id === '<created>') {
      const created = await users.createUser({
        name: 'Get Setup User',
        email: `get-${randomUUID()}@example.test`,
      });
      expect(created.status()).toBe(201);
      id = (await created.json()).data.id;
    }

    const response = await users.getUser(id);
    expectStatus(response, row.expected_status_code);
    const body = await response.json();
    expect(body).toMatchObject(JSON.parse(String(row.expected_response_body)));
    if (response.ok()) expectUserProfile(body.data);
  });
}
