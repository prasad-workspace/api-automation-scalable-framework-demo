import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.carts.create;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No create-cart test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};
const missingId = '00000000-0000-4000-8000-000000000001';

test.describe('Create Cart API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let requestBody: string;
  let userId: string;
  let secondUserId: string;
  let productId: string;
  let secondProductId: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setup = String(row.setup ?? '');
    const setupHeaders = setup.includes('login') ? await loginAndGetAuthHeaders(client) : {};
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = setup.includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    userId = missingId;
    secondUserId = missingId;
    productId = missingId;
    secondProductId = missingId;

    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    if (setup.includes('create-user') || setup.includes('create-cart')) {
      const user = await client.userClient.createUser(
        { name: `Cart User ${suffix}`, email: `cart-user-${suffix}@example.test` },
        { headers: setupHeaders },
      );
      expect(user.status()).toBe(201);
      userId = (await user.json()).data.id;
    }
    if (setup.includes('second-user')) {
      const user = await client.userClient.createUser(
        { name: `Second Cart User ${suffix}`, email: `cart-user-second-${suffix}@example.test` },
        { headers: setupHeaders },
      );
      expect(user.status()).toBe(201);
      secondUserId = (await user.json()).data.id;
    }
    if (setup.includes('create-product') || setup.includes('create-cart')) {
      const category = await client.categoryClient.createCategory({ name: `Cart Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201);
      const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct(
        { name: `Cart Product ${suffix}`, price: 12.5, stock: 5, categoryId },
        { headers: setupHeaders },
      );
      expect(product.status()).toBe(201);
      productId = (await product.json()).data.id;
      if (setup.includes('second-product')) {
        const secondProduct = await client.productClient.createProduct(
          { name: `Second Cart Product ${suffix}`, price: 8.25, stock: 5, categoryId },
          { headers: setupHeaders },
        );
        expect(secondProduct.status()).toBe(201);
        secondProductId = (await secondProduct.json()).data.id;
      }
    }

    requestBody = String(row.request_body)
      .replaceAll('<user_id>', userId)
      .replaceAll('<second_user_id>', secondUserId)
      .replaceAll('<product_id>', productId)
      .replaceAll('<second_product_id>', secondProductId);
  });

  for (const row of testCases) {
    test(
      row.test_name,
      { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } },
      async ({ client }) => {
        const response = await client.cartClient.createCart(JSON.parse(requestBody), { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expected = JSON.parse(String(row.expected_response_body)
          .replaceAll('<user_id>', userId)
          .replaceAll('<product_id>', productId)
          .replaceAll('<second_product_id>', secondProductId));
        if (response.status() === 201) {
          expect(body).toEqual({
            data: {
              ...expected.data,
              id: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
              createdAt: expect.any(String),
              updatedAt: expect.any(String),
            },
          });
          expectTimestamp(body.data.createdAt);
          expectTimestamp(body.data.updatedAt);
        } else {
          expect(body).toEqual(expected);
        }
      },
    );
  }
});
