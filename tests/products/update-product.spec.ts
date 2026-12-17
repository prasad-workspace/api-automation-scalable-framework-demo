import { randomInt, randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.products.update;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No update-product test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Update Product API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let productId: string;
  let productName: string;
  let updatedName: string;
  let name2: string;
  let name100: string;
  let name101: string;
  let categoryId: string;
  let alternateCategoryId: string;
  let product: any;
  let requestBody: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };

    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    productName = `Original Product ${suffix}`;
    updatedName = `Updated Product ${suffix}`;
    name2 = String.fromCharCode(0x4e00 + randomInt(0x9fff - 0x4e00), 0x4e00 + randomInt(0x9fff - 0x4e00));
    name100 = `${'P'.repeat(88)}${suffix}`;
    name101 = `${'P'.repeat(89)}${suffix}`;
    productId = String(row.product_id);
    product = undefined;
    const category = await client.categoryClient.createCategory({ name: `Update Product Category ${suffix}` }, { headers: setupHeaders });
    expect(category.status()).toBe(201);
    categoryId = (await category.json()).data.id;
    alternateCategoryId = categoryId;

    if (String(row.setup ?? '').includes('alternate-category')) {
      const alternateCategory = await client.categoryClient.createCategory({ name: `Alternate Product Category ${suffix}` }, { headers: setupHeaders });
      expect(alternateCategory.status()).toBe(201);
      alternateCategoryId = (await alternateCategory.json()).data.id;
    }

    if (String(row.setup ?? '').includes('create-product')) {
      const created = await client.productClient.createProduct(
        { name: productName, description: 'Original description', price: 10.5, stock: 20, categoryId },
        { headers: setupHeaders },
      );
      expect(created.status()).toBe(201);
      product = (await created.json()).data;
      productId = product.id;
    } else if (productId === '<missing>') {
      productId = '00000000-0000-4000-8000-000000000001';
    }

    requestBody = String(row.request_body)
      .replaceAll('<product_name>', productName)
      .replaceAll('<updated_name>', updatedName)
      .replaceAll('<name_2>', name2)
      .replaceAll('<name_100>', name100)
      .replaceAll('<name_101>', name101)
      .replaceAll('<category_id>', categoryId)
      .replaceAll('<alternate_category_id>', alternateCategoryId)
      .replaceAll('<missing_category_id>', '00000000-0000-4000-8000-000000000001')
      .replaceAll('<description_1000>', 'D'.repeat(1000))
      .replaceAll('<description_1001>', 'D'.repeat(1001));
  });

  for (const row of testCases) {
    test(
      row.test_name,
      {
        tag: parseTestTags(row.test_tags),
        annotation: { type: 'test-id', description: String(row.test_ids) },
      },
      async ({ client }) => {
        const response = await client.productClient.updateProduct(productId, JSON.parse(requestBody), { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expected = JSON.parse(String(row.expected_response_body)
          .replaceAll('<product_name>', productName)
          .replaceAll('<updated_name>', updatedName)
          .replaceAll('<name_2>', name2)
          .replaceAll('<name_100>', name100)
          .replaceAll('<category_id>', categoryId)
          .replaceAll('<alternate_category_id>', alternateCategoryId)
          .replaceAll('<description_1000>', 'D'.repeat(1000)));
        if (response.status() === 200) {
          expect(body).toEqual({ data: { ...expected.data, id: product.id, createdAt: product.createdAt, updatedAt: expect.any(String) } });
          expectTimestamp(body.data.createdAt);
          expectTimestamp(body.data.updatedAt);
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
