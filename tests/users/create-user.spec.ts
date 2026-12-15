import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { expectStatus, expectUserProfile, expectTimestamp } from '../../src/assertions/common.assertions.js';
import { UsersClient } from '../../src/clients/users.client.js';
import { readExcel } from '../../src/data/read-excel.js';
import { workbook } from '../../src/data/users-workbook.js';

for (const row of readExcel(workbook, 'Create User')) {
  test(`[${row.test_ids}] ${row.test_name}`, async ({ request }) => {
    const users = new UsersClient(request);
    const email = `user-${randomUUID()}@example.test`;
    let requestBody = String(row.request_body).replaceAll('<email>', email);
    requestBody = requestBody.replaceAll('<long_name>', 'A'.repeat(81));

    if (row.setup === 'duplicate') {
      const seed = await users.createUser({ name: 'Existing User', email });
      expect(seed.status()).toBe(201);
      requestBody = requestBody.replaceAll('<duplicate_email>', email);
    }

    const response = await users.createUser(JSON.parse(requestBody));
    expectStatus(response, row.expected_status_code);
    const body = await response.json();
    const expected = JSON.parse(String(row.expected_response_body).replaceAll('<email>', email));
    expect(body).toMatchObject(expected);

    if (response.status() === 201) {
      expectUserProfile(body.data);
      expectTimestamp(body.data.createdAt);
      expectTimestamp(body.data.updatedAt);
    }
  });
}
