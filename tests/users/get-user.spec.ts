import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { readExcel } from '../../src/data/read-excel';
import { workbook } from '../../src/data/users-workbook';

for (const row of readExcel(workbook, 'Get User')) {
  test.describe(row.test_ids, () => {
    let userId: string;
    let createdUser: any;

    test.beforeEach(async ({ client }) => {
      userId = String(row.user_id);
      createdUser = undefined;

      if (userId === '<created>') {
        const email = `get-${randomUUID()}@example.test`;
        const response = await client.userClient.createUser({
          name: 'Get Setup User',
          email,
        });
        expect(response.status()).toBe(201);
        createdUser = (await response.json()).data;
        userId = createdUser.id;
      }
    });

    test(row.test_name, async ({ client }) => {
      const response = await client.userClient.getUser(userId);
      expectStatus(response, row.expected_status_code);
      expectJsonContentType(response);

      const body: any = await response.json();
      const responseBody = JSON.parse(String(row.expected_response_body));

      if (response.status() === 200) {
        expect(createdUser.name).toBe(responseBody.data.name);
        expect(body).toEqual({ data: createdUser });
      } else {
        expect(body).toEqual(responseBody);
      }
    });
  });
}
