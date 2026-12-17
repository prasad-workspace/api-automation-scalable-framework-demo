import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectEmptyBody, expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.categories.delete;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No delete-category test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Delete Category API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let categoryId: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    categoryId = String(row.category_id);

    if (String(row.setup ?? '').includes('create-category')) {
      const created = await client.categoryClient.createCategory(
        { name: `Delete Category ${randomUUID()}` },
        { headers: setupHeaders },
      );
      expect(created.status()).toBe(201);
      categoryId = (await created.json()).data.id;

      if (String(row.setup ?? '').includes('referenced-product')) {
        const product = await client.productClient.createProduct(
          { name: `Reference Product ${randomUUID()}`, price: 1.25, stock: 5, categoryId },
          { headers: setupHeaders },
        );
        expect(product.status()).toBe(201);
      }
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
        const response = await client.categoryClient.deleteCategory(categoryId, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);

        if (response.status() === 204) {
          await expectEmptyBody(response);
          const followUp = await client.categoryClient.getCategory(categoryId, { headers: requestHeaders });
          expectStatus(followUp, 404);
          expectJsonContentType(followUp);
          expect(await followUp.json()).toEqual({
            error: { code: 'CATEGORY_NOT_FOUND', message: 'Category was not found.' },
          });
        } else {
          expectJsonContentType(response);
          expect(await response.json()).toEqual(JSON.parse(String(row.expected_response_body)));
        }
      },
    );
  }
});
