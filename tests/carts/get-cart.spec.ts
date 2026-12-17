import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.carts.get;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No get-cart test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};
const missingId = '00000000-0000-4000-8000-000000000001';

test.describe('Get Cart API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let cartId: string;
  let userId: string;
  let productId: string;
  let cart: any;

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
    productId = missingId;
    cartId = String(row.cart_id).replaceAll('<missing_cart_id>', missingId);
    cart = undefined;

    if (setup.includes('create-cart')) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const user = await client.userClient.createUser(
        { name: `Get Cart User ${suffix}`, email: `get-cart-${suffix}@example.test` },
        { headers: setupHeaders },
      );
      expect(user.status()).toBe(201);
      userId = (await user.json()).data.id;
      const category = await client.categoryClient.createCategory({ name: `Get Cart Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201);
      const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct(
        { name: `Get Cart Product ${suffix}`, price: 12.5, stock: 5, categoryId },
        { headers: setupHeaders },
      );
      expect(product.status()).toBe(201);
      productId = (await product.json()).data.id;
      const createdCart = await client.cartClient.createCart(
        { userId, items: [{ productId, quantity: 2 }] },
        { headers: setupHeaders },
      );
      expect(createdCart.status()).toBe(201);
      cart = (await createdCart.json()).data;
      cartId = cart.id;
    }
  });

  for (const row of testCases) {
    test(
      row.test_name,
      { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } },
      async ({ client }) => {
        const response = await client.cartClient.getCart(cartId, { headers: requestHeaders });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expected = JSON.parse(String(row.expected_response_body)
          .replaceAll('<user_id>', userId)
          .replaceAll('<product_id>', productId));
        if (response.status() === 200) {
          expect(body).toEqual({
            data: {
              ...expected.data,
              id: cart.id,
              createdAt: cart.createdAt,
              updatedAt: cart.updatedAt,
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
