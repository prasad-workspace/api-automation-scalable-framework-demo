import { randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.carts.list;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No list-carts test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};
const cartIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

test.describe('List Carts API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let query: { page?: number; limit?: number };
  let seedCarts: boolean;
  let emptyPage: boolean;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setup = String(row.setup ?? '');
    const setupHeaders = setup.includes('login') ? await loginAndGetAuthHeaders(client) : {};
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = setup.includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };
    const page = row.page == null || row.page === '' ? undefined : Number(row.page);
    const limit = row.limit == null || row.limit === '' ? undefined : Number(row.limit);
    query = { ...(page !== undefined && { page }), ...(limit !== undefined && { limit }) };
    seedCarts = setup.includes('seed-carts');
    emptyPage = page === 100000;

    if (seedCarts) {
      const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
      const user = await client.userClient.createUser(
        { name: `Cart List User ${suffix}`, email: `cart-list-${suffix}@example.test` },
        { headers: setupHeaders },
      );
      expect(user.status()).toBe(201);
      const userId = (await user.json()).data.id;
      const category = await client.categoryClient.createCategory({ name: `Cart List Category ${suffix}` }, { headers: setupHeaders });
      expect(category.status()).toBe(201);
      const categoryId = (await category.json()).data.id;
      const product = await client.productClient.createProduct(
        { name: `Cart List Product ${suffix}`, price: 5, stock: 5, categoryId },
        { headers: setupHeaders },
      );
      expect(product.status()).toBe(201);
      const productId = (await product.json()).data.id;
      const count = (query.page ?? 1) * (query.limit ?? 5);
      for (let index = 0; index < count; index++) {
        const seededCart = await client.cartClient.createCart(
          { userId, items: [{ productId, quantity: 1 }] },
          { headers: setupHeaders },
        );
        expect(seededCart.status()).toBe(201);
      }
    }
  });

  for (const row of testCases) {
    test(
      row.test_name,
      { tag: parseTestTags(row.test_tags), annotation: { type: 'test-id', description: String(row.test_ids) } },
      async ({ client }) => {
        const response = await client.cartClient.listCarts({ headers: requestHeaders, params: query });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        if (response.status() === 200) {
          const page = query.page ?? 1;
          const limit = query.limit ?? 5;
          expect(body).toEqual({
            data: expect.any(Array),
            pagination: { page, limit, total: expect.any(Number), totalPages: expect.any(Number) },
          });
          expect(body.pagination.totalPages).toBe(Math.ceil(body.pagination.total / limit));
          expect(body.data.length).toBeLessThanOrEqual(limit);
          if (seedCarts) expect(body.data).toHaveLength(limit);
          if (emptyPage) {
            expect(body.data).toEqual([]);
            expect(body.pagination.totalPages).toBeLessThan(page);
          }
          for (const cart of body.data) {
            expect(cart).toEqual({
              id: expect.stringMatching(cartIdPattern),
              userId: expect.stringMatching(cartIdPattern),
              items: expect.any(Array),
              createdAt: expect.any(String),
              updatedAt: expect.any(String),
            });
            expect(cart.items.length).toBeGreaterThan(0);
            for (const item of cart.items) {
              expect(item).toEqual({ productId: expect.stringMatching(cartIdPattern), quantity: expect.any(Number) });
              expect(Number.isInteger(item.quantity)).toBe(true);
              expect(item.quantity).toBeGreaterThan(0);
            }
            expectTimestamp(cart.createdAt);
            expectTimestamp(cart.updatedAt);
          }
        } else {
          expect(body).toEqual(JSON.parse(String(row.expected_response_body)));
        }
      },
    );
  }
});
