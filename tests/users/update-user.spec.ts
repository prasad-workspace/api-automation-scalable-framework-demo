import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { readExcel } from '../../src/data/read-excel';
import { workbook } from '../../src/data/users-workbook';

for (const row of readExcel(workbook, 'Update User')) {
  test.describe(row.test_ids, () => {
    let user: any;
    let email: string;
    let requestBody: string;

    test.beforeEach(async ({ client }) => {
      const seed = await client.userClient.createUser({
        name: 'Update Setup User',
        email: `setup-${randomUUID()}@example.test`,
      });
      expect(seed.status()).toBe(201);
      user = (await seed.json()).data;
      email = `updated-${randomUUID()}@example.test`;
      requestBody = String(row.request_body).replaceAll('<email>', email);
    });

    test(row.test_name, async ({ client }) => {
      const response = await client.userClient.updateUser(user.id, JSON.parse(requestBody));
      expectStatus(response, row.expected_status_code);
      expectJsonContentType(response);

      const body: any = await response.json();
      const responseBody = JSON.parse(String(row.expected_response_body).replaceAll('<email>', email));

      if (response.status() === 200) {
        expect(body).toEqual({
          data: {
            id: user.id,
            createdAt: user.createdAt,
            ...responseBody.data,
            updatedAt: expect.any(String),
          },
        });
        expectTimestamp(body.data.updatedAt);
      } else {
        expect(body).toEqual(responseBody);
      }
    });
  });
}
