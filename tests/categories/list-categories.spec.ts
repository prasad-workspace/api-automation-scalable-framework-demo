import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.categories.list;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No list-categories test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('List Categories API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let query: { page?: number; limit?: number };

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    const page = row.page == null || row.page === '' ? undefined : Number(row.page);
    const limit = row.limit == null || row.limit === '' ? undefined : Number(row.limit);
    query = {
      ...(page !== undefined && { page }),
      ...(limit !== undefined && { limit }),
    };

    if (row.expected_status_code === 200) {
      const seedCount = (query.page ?? 1) * (query.limit ?? 5);
      for (let index = 0; index < seedCount; index++) {
        const seeded = await client.categoryClient.createCategory(
          { name: `List Category ${randomUUID()}` },
          { headers: setupHeaders },
        );
        expect(seeded.status()).toBe(201);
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
        const response = await client.categoryClient.listCategories({ headers: requestHeaders, params: query });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expected = JSON.parse(String(row.expected_response_body));
        if (response.status() === 200) {
          const page = query.page ?? 1;
          const limit = query.limit ?? 5;
          expect(body).toEqual({
            data: expect.any(Array),
            pagination: { page, limit, total: expect.any(Number), totalPages: expect.any(Number) },
          });
          expect(body.data).toHaveLength(limit);
          expect(body.pagination.totalPages).toBe(Math.ceil(body.pagination.total / limit));
          for (const category of body.data) {
            expect(category).toEqual({
              id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
              name: expect.stringMatching(/\S/),
              ...(category.description !== undefined && { description: expect.any(String) }),
              createdAt: expect.any(String),
              updatedAt: expect.any(String),
            });
            expectTimestamp(category.createdAt);
            expectTimestamp(category.updatedAt);
          }
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
