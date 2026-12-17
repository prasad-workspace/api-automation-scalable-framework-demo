import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.users.list;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No list-users test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('List Users API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let query: { role?: string; page?: number; limit?: number };

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    requestHeaders = {};
    if (String(row.setup ?? '').includes('login')) {
      requestHeaders = await loginAndGetAuthHeaders(client);
    }
    if (row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)) {
      requestHeaders = { ...requestHeaders, ...(row.headers as RequestHeaders) };
    }
    const filterRole = row.filter_role == null ? undefined : String(row.filter_role);
    const page = row.page == null || row.page === '' ? undefined : Number(row.page);
    const limit = row.limit == null || row.limit === '' ? undefined : Number(row.limit);
    query = {
      ...(filterRole && { role: filterRole }),
      ...(page !== undefined && { page }),
      ...(limit !== undefined && { limit }),
    };

    if (row.expected_status_code === 200) {
      const role = filterRole === 'admin' ? 'admin' : 'user';
      const seedCount = (limit ?? 5) * (page ?? 1);
      for (let index = 0; index < seedCount; index++) {
        const response = await client.userClient.createUser(
          {
            name: `List Setup User ${index + 1}`,
            email: `list-${randomUUID()}@example.test`,
            role,
          },
          { headers: requestHeaders },
        );
        expect(response.status()).toBe(201);
      }
    }
  });

  for (const row of testCases) {
    test(
      row.test_name,
      {
        tag: parseTestTags(row.test_tags),
        annotation: { type: 'test-id', description: String(row.test_ids) },
      },
      async ({ client }) => {
        const response = await client.userClient.listUsers(query, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body: any = await response.json();
        const responseBody = JSON.parse(String(row.expected_response_body));

        if (response.status() === 200) {
          const expectedPage = query.page ?? 1;
          const expectedLimit = query.limit ?? 5;
          expect(body).toEqual({
            data: expect.any(Array),
            pagination: {
              page: expectedPage,
              limit: expectedLimit,
              total: expect.any(Number),
              totalPages: expect.any(Number),
            },
          });
          expect(body.data.length).toBeGreaterThan(0);
          expect(body.data.length).toBe(expectedLimit);
          expect(body.pagination.totalPages).toBe(Math.ceil(body.pagination.total / expectedLimit));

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
      },
    );
  }
});
