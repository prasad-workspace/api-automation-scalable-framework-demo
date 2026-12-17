import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndSetAuthHeader } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';

const { fileName, sheetName } = testDataMapping.users.get;
const testCases = await readExcelFile(fileName, sheetName);

for (const row of testCases) {
  test.describe(row.test_ids, () => {
    let userId: string;
    let createdUser: any;

    test.beforeEach(async ({ client }) => {
      client.setHeaders({});
      if (String(row.setup ?? '').includes('login')) {
        await loginAndSetAuthHeader(client);
      }
      if (row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)) {
        client.setHeaders({ ...client.getHeaders(), ...(row.headers as Record<string, string>) });
      }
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

    test(row.test_name, { tag: parseTestTags(row.test_tags) }, async ({ client }) => {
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
