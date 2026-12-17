import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndSetAuthHeader } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';

const { fileName, sheetName } = testDataMapping.users.list;
const testCases = await readExcelFile(fileName, sheetName);

for (const row of testCases) {
  test.describe(row.test_ids, () => {
    let query: { role?: string };
    let createdUser: any;

    test.beforeEach(async ({ client }) => {
      client.setHeaders({});
      if (String(row.setup ?? '').includes('login')) {
        await loginAndSetAuthHeader(client);
      }
      if (row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)) {
        client.setHeaders({ ...client.getHeaders(), ...(row.headers as Record<string, string>) });
      }
      const filterRole = row.filter_role == null ? undefined : String(row.filter_role);
      query = filterRole ? { role: filterRole } : {};
      createdUser = undefined;

      if (row.expected_status_code === 200) {
        const role = filterRole === 'admin' ? 'admin' : 'user';
        const response = await client.userClient.createUser({
          name: 'List Setup User',
          email: `list-${randomUUID()}@example.test`,
          role,
        });
        expect(response.status()).toBe(201);
        createdUser = (await response.json()).data;
      }
    });

    test(row.test_name, { tag: parseTestTags(row.test_tags) }, async ({ client }) => {
      const response = await client.userClient.listUsers(query);
      expectStatus(response, row.expected_status_code);
      expectJsonContentType(response);

      const body: any = await response.json();
      const responseBody = JSON.parse(String(row.expected_response_body));

      if (response.status() === 200) {
        expect(body).toEqual({ data: expect.any(Array) });
        expect(body.data.length).toBeGreaterThan(0);
        expect(body.data).toContainEqual(createdUser);

        for (const user of body.data) {
          expect(user).toEqual({
            id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
            name: expect.stringMatching(/\S/),
            email: expect.stringMatching(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
            role: row.filter_role ? String(row.filter_role) : expect.stringMatching(/^(user|admin)$/),
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
          });
          expectTimestamp(user.createdAt);
          expectTimestamp(user.updatedAt);
        }
      } else {
        expect(body).toEqual(responseBody);
      }
    });
  });
}
