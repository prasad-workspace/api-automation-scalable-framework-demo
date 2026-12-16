import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectEmptyBody, expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { readExcel } from '../../src/data/read-excel';
import { workbook } from '../../src/data/users-workbook';

for (const row of readExcel(workbook, 'Delete User')) {
  test.describe(row.test_ids, () => {
    let userId: string;

    test.beforeEach(async ({ client }) => {
      userId = String(row.user_id);

      if (userId === '<created>') {
        const created = await client.userClient.createUser({
          name: 'Delete Setup User',
          email: `delete-${randomUUID()}@example.test`,
        });
        expect(created.status()).toBe(201);
        userId = (await created.json()).data.id;
      }
    });

    test(row.test_name, async ({ client }) => {
      const response = await client.userClient.deleteUser(userId);
      expectStatus(response, row.expected_status_code);

      if (row.expected_response_body === 'EMPTY') {
        await expectEmptyBody(response);
      } else {
        expectJsonContentType(response);
        const body = await response.json();
        const responseBody = JSON.parse(String(row.expected_response_body));
        expect(body).toEqual(responseBody);
      }
    });
  });
}
