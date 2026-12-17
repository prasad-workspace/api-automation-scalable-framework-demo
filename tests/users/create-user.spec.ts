import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndSetAuthHeader } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';

const { fileName, sheetName } = testDataMapping.users.create;
const testCases = await readExcelFile(fileName, sheetName);

for (const row of testCases) {
  test.describe(row.test_ids, () => {
    let email: string;
    let requestBody: string;

    test.beforeEach(async ({ client }) => {
      client.setHeaders({});
      if (String(row.setup ?? '').includes('login')) {
        await loginAndSetAuthHeader(client);
      }
      if (row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)) {
        client.setHeaders({ ...client.getHeaders(), ...(row.headers as Record<string, string>) });
      }
      email = `user-${randomUUID()}@example.test`;
      requestBody = String(row.request_body).replaceAll('<email>', email);
      requestBody = requestBody.replaceAll('<long_name>', 'A'.repeat(81));

      if (row.setup === 'duplicate') {
        const seed = await client.userClient.createUser({ name: 'Existing User', email });
        expect(seed.status()).toBe(201);
        requestBody = requestBody.replaceAll('<duplicate_email>', email);
      }
    });

    test(row.test_name, { tag: parseTestTags(row.test_tags) }, async ({ client }) => {
      const response = await client.userClient.createUser(JSON.parse(requestBody));
      expectStatus(response, row.expected_status_code);
      expectJsonContentType(response);
      const body: any = await response.json();
      const responseBody = JSON.parse(String(row.expected_response_body).replaceAll('<email>', email));

      if (response.status() === 201) {
        expect(body).toEqual({
          data: {
            ...responseBody.data,
            id: expect.any(String),
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
          },
        });
        expectTimestamp(body.data.createdAt);
        expectTimestamp(body.data.updatedAt);
      } else {
        expect(body).toEqual(responseBody);
      }
    });
  });
}
