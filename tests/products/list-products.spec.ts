import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.products.list;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No list-product test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('List Products API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let query: { categoryId?: string; page?: number; limit?: number };
  let missingCategoryFilter = false;
  let emptyPage = false;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };

    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    const categoryResponse = await client.categoryClient.createCategory({ name: `Products List ${suffix}` }, { headers: setupHeaders });
    expect(categoryResponse.status()).toBe(201);
    const categoryId = (await categoryResponse.json()).data.id;
    let otherCategoryId = '';
    if (String(row.setup ?? '').includes('filter-products')) {
      const otherCategory = await client.categoryClient.createCategory({ name: `Other Products ${suffix}` }, { headers: setupHeaders });
      expect(otherCategory.status()).toBe(201);
      otherCategoryId = (await otherCategory.json()).data.id;
    }

    const page = row.page == null || row.page === '' ? undefined : Number(row.page);
    const limit = row.limit == null || row.limit === '' ? undefined : Number(row.limit);
    const requestedCategory = row.category_id == null || row.category_id === '' ? undefined : String(row.category_id);
    missingCategoryFilter = requestedCategory === '<missing_category_id>';
    emptyPage = String(row.setup ?? '').includes('page-boundary');
    query = {
      ...(requestedCategory && { categoryId: missingCategoryFilter ? '00000000-0000-4000-8000-000000000001' : categoryId }),
      ...(page !== undefined && { page }),
      ...(limit !== undefined && { limit }),
    };

    if (row.expected_status_code === 200 && String(row.setup ?? '').includes('seed-products')) {
      const seedCount = emptyPage
        ? ((query.page ?? 1) - 1) * (query.limit ?? 5)
        : (query.page ?? 1) * (query.limit ?? 5);
      if (String(row.setup ?? '').includes('filter-products')) {
        for (let index = 0; index < 7; index++) {
          const other = await client.productClient.createProduct(
            { name: `Nonmatching ${suffix} ${index}`, price: 2, stock: 4, categoryId: otherCategoryId },
            { headers: setupHeaders },
          );
          expect(other.status()).toBe(201);
        }
      }
      for (let index = 0; index < seedCount; index++) {
        const seeded = await client.productClient.createProduct(
          { name: `Matching ${suffix} ${index}`, price: 3.5, stock: 8, categoryId },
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
        const response = await client.productClient.listProducts(query, { headers: requestHeaders });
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
          expect(body.pagination.totalPages).toBe(Math.ceil(body.pagination.total / limit));
          if (missingCategoryFilter || emptyPage) {
            expect(body.data).toEqual([]);
            if (missingCategoryFilter) {
              expect(body.pagination.total).toBe(0);
              expect(body.pagination.totalPages).toBe(0);
            } else {
              expect(body.pagination.total).toBe((page - 1) * limit);
              expect(body.pagination.totalPages).toBe(page - 1);
            }
          } else {
            expect(body.data).toHaveLength(limit);
          }
          for (const product of body.data) {
            expect(product).toEqual({
              id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
              name: expect.stringMatching(/\S/),
              ...(product.description !== undefined && { description: expect.any(String) }),
              price: expect.any(Number),
              stock: expect.any(Number),
              categoryId: expect.any(String),
              createdAt: expect.any(String),
              updatedAt: expect.any(String),
            });
            if (query.categoryId && !missingCategoryFilter) expect(product.categoryId).toBe(query.categoryId);
            expectTimestamp(product.createdAt);
            expectTimestamp(product.updatedAt);
          }
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
