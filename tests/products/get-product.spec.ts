import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.products.get;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No get-product test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Get Product API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let productId: string;
  let productName = '';
  let categoryId = '';
  let product: any;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    productId = String(row.product_id);
    product = undefined;

    if (String(row.setup ?? '').includes('create-product')) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const category = await client.categoryClient.createCategory({ name: `Get Product Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201);
      categoryId = (await category.json()).data.id;
      productName = `Get Product ${suffix}`;
      const created = await client.productClient.createProduct(
        { name: productName, description: 'Original description', price: 19.95, stock: 12, categoryId },
        { headers: setupHeaders },
      );
      expect(created.status()).toBe(201);
      product = (await created.json()).data;
      productId = product.id;
    } else if (productId === '<missing>') {
      productId = '00000000-0000-4000-8000-000000000001';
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
        const response = await client.productClient.getProduct(productId, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expected = JSON.parse(String(row.expected_response_body)
          .replaceAll('<product_name>', productName)
          .replaceAll('<category_id>', categoryId));
        if (response.status() === 200) {
          expect(body).toEqual({ data: { ...expected.data, id: product.id, createdAt: product.createdAt, updatedAt: product.updatedAt } });
          expectTimestamp(body.data.createdAt);
          expectTimestamp(body.data.updatedAt);
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
