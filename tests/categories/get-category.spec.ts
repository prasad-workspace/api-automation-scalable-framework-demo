import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.categories.get;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No get-category test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Get Category API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let categoryId: string;
  let categoryName = '';
  let createdCategory: any;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    createdCategory = undefined;
    categoryId = String(row.category_id);

    if (String(row.setup ?? '').includes('create-category')) {
      const created = await client.categoryClient.createCategory(
        { name: `Get Category ${randomUUID()}`, description: 'Seed description' },
        { headers: setupHeaders },
      );
      expect(created.status()).toBe(201);
      createdCategory = (await created.json()).data;
      categoryName = createdCategory.name;
      categoryId = createdCategory.id;
    } else if (categoryId === '<missing>') {
      categoryId = '00000000-0000-4000-8000-000000000001';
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
        const response = await client.categoryClient.getCategory(categoryId, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expected = JSON.parse(String(row.expected_response_body).replaceAll('<category_name>', categoryName));
        if (response.status() === 200) {
          expect(body).toEqual({ data: { ...expected.data, id: createdCategory.id, createdAt: createdCategory.createdAt, updatedAt: createdCategory.updatedAt } });
          expectTimestamp(body.data.createdAt);
          expectTimestamp(body.data.updatedAt);
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
