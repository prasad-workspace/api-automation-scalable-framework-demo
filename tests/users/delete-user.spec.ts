import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectEmptyBody, expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndSetAuthHeader } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';

const { fileName, sheetName } = testDataMapping.users.delete;
const testCases = await readExcelFile(fileName, sheetName);

for (const row of testCases) {
  test.describe(row.test_ids, () => {
    let userId: string;

    test.beforeEach(async ({ client }) => {
      client.setHeaders({});
      if (String(row.setup ?? '').includes('login')) {
        await loginAndSetAuthHeader(client);
      }
      if (row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)) {
        client.setHeaders({ ...client.getHeaders(), ...(row.headers as Record<string, string>) });
      }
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

    test(row.test_name, { tag: parseTestTags(row.test_tags) }, async ({ client }) => {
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
