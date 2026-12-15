import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { expectStatus, expectTimestamp, expectUserProfile } from '../../src/assertions/common.assertions.js';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'Update User')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    const seed = await users.createUser({
      name: 'Update Setup User',
      email: `setup-${randomUUID()}@example.test`,
    });
    expect(seed.status()).toBe(201);
    const { data: user } = await seed.json();
    const email = `updated-${randomUUID()}@example.test`;
    const requestBody = String(row.request_body).replaceAll('<email>', email);
    const response = await users.updateUser(user.id, JSON.parse(requestBody));

    expectStatus(response, row.expected_status_code);
    const body = await response.json();
    const expected = JSON.parse(String(row.expected_response_body).replaceAll('<email>', email));
    expect(body).toMatchObject(expected);
    if (response.ok()) {
      expectUserProfile(body.data);
      expect(body.data.id).toBe(user.id);
      expectTimestamp(body.data.updatedAt);
    }
  });
}
