import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectEmptyBody, expectJsonContentType, expectStatus } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.carts.delete;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No delete-cart test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};
const missingId = '00000000-0000-4000-8000-000000000001';

test.describe('Delete Cart API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let cartId: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setup = String(row.setup ?? '');
    const setupHeaders = setup.includes('login') ? await loginAndGetAuthHeaders(client) : {};
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = setup.includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    cartId = String(row.cart_id).replaceAll('<missing_cart_id>', missingId);

    if (setup.includes('create-cart')) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const user = await client.userClient.createUser(
        { name: `Delete Cart User ${suffix}`, email: `delete-cart-${suffix}@example.test` },
        { headers: setupHeaders },
      );
      expect(user.status()).toBe(201);
      const userId = (await user.json()).data.id;
      const category = await client.categoryClient.createCategory({ name: `Delete Cart Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201);
      const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct(
        { name: `Delete Cart Product ${suffix}`, price: 12.5, stock: 5, categoryId },
        { headers: setupHeaders },
      );
      expect(product.status()).toBe(201);
      const productId = (await product.json()).data.id;
      const createdCart = await client.cartClient.createCart(
        { userId, items: [{ productId, quantity: 2 }] },
        { headers: setupHeaders },
      );
      expect(createdCart.status()).toBe(201);
      cartId = (await createdCart.json()).data.id;
    }
  });

  for (const row of testCases) {
    test(
      row.test_name,
      { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } },
      async ({ client }) => {
        const response = await client.cartClient.deleteCart(cartId, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);

        if (response.status() === 204) {
          await expectEmptyBody(response);
          const followUp = await client.cartClient.getCart(cartId, { headers: requestHeaders });
          expectStatus(followUp, 404);
          expectJsonContentType(followUp);
          expect(await followUp.json()).toEqual({ error: { code: 'CART_NOT_FOUND', message: 'Cart was not found.' } });
        } else {
          expectJsonContentType(response);
          expect(await response.json()).toEqual(JSON.parse(String(row.expected_response_body)));
        }
      },
    );
  }
});
