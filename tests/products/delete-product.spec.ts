import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectEmptyBody, expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.products.delete;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No delete-product test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Delete Product API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let productId: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    productId = String(row.product_id);

    if (String(row.setup ?? '').includes('create-product')) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const category = await client.categoryClient.createCategory({ name: `Delete Product Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201);
      const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct(
        { name: `Delete Setup Product ${suffix}`, price: 12.5, stock: 10, categoryId },
        { headers: setupHeaders },
      );
      expect(product.status()).toBe(201);
      productId = (await product.json()).data.id;

      if (String(row.setup ?? '').includes('cart-reference') || String(row.setup ?? '').includes('order-reference')) {
        const user = await client.userClient.createUser(
          { name: `Product Reference User ${suffix}`, email: `product-reference-${suffix}@example.test` },
          { headers: setupHeaders },
        );
        expect(user.status()).toBe(201);
        const userId = (await user.json()).data.id;
        const cart = await client.cartClient.createCart(
          { userId, items: [{ productId, quantity: 1 }] },
          { headers: setupHeaders },
        );
        expect(cart.status()).toBe(201);
        const cartId = (await cart.json()).data.id;

        if (String(row.setup ?? '').includes('order-reference')) {
          const order = await client.orderClient.createOrder({ cartId }, { headers: setupHeaders });
          expect(order.status()).toBe(201);
          const cartDelete = await client.cartClient.deleteCart(cartId, { headers: setupHeaders });
          expect(cartDelete.status()).toBe(204);
        }
      }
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
        const response = await client.productClient.deleteProduct(productId, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);

        if (response.status() === 204) {
          await expectEmptyBody(response);
          const followUp = await client.productClient.getProduct(productId, { headers: requestHeaders });
          expectStatus(followUp, 404);
          expectJsonContentType(followUp);
          expect(await followUp.json()).toEqual({ error: { code: 'PRODUCT_NOT_FOUND', message: 'Product was not found.' } });
        } else {
          expectJsonContentType(response);
          expect(await response.json()).toEqual(JSON.parse(String(row.expected_response_body)));
        }
      },
    );
  }
});
