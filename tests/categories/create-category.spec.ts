import { randomInt, randomUUID } from 'node:crypto';
import { expect, test } from '../../src/fixtures/client.fixture';
import { expectJsonContentType, expectStatus, expectTimestamp } from '../../src/assertions/common.assertions';
import { testDataMapping } from '../../src/data/test-data-mapping';
import { loginAndGetAuthHeaders } from '../../src/utils/authentication-setup';
import { readExcelFile } from '../../src/utils/excel-reader';
import { parseTestTags } from '../../src/utils/test-tags';
import type { RequestHeaders } from '../../shared/mock-auth';

const { fileName, sheetName } = testDataMapping.categories.create;
const testCases = await readExcelFile(fileName, sheetName);
const testCasesById = new Map(testCases.map((row) => [String(row.test_ids), row]));
const getTestCase = (testId: string | undefined) => {
  const row = testId ? testCasesById.get(testId) : undefined;
  if (!row) throw new Error(`No create-category test data found for test ID "${testId ?? 'missing'}".`);
  return row;
};

test.describe('Create Category API Test Suite', () => {
  let requestHeaders: RequestHeaders;
  let requestBody: string;
  let uniqueName: string;
  let minimumName: string;
  let name60: string;
  let name61: string;
  let nameSuffix: string;

  test.beforeEach(async ({ client }, testInfo) => {
    const testId = testInfo.annotations.find((annotation) => annotation.type === 'test-id')?.description;
    const row = getTestCase(testId);
    const setupHeaders = await loginAndGetAuthHeaders(client);
    const rowHeaders = row.headers && typeof row.headers === 'object' && !Array.isArray(row.headers)
      ? row.headers as RequestHeaders
      : {};
    requestHeaders = String(row.setup ?? '').includes('login') ? { ...setupHeaders, ...rowHeaders } : { ...rowHeaders };

    nameSuffix = randomUUID().replaceAll('-', '').slice(0, 12);
    uniqueName = `Category ${nameSuffix}`;
    minimumName = String.fromCharCode(0x4e00 + randomInt(0x9fff - 0x4e00), 0x4e00 + randomInt(0x9fff - 0x4e00));
    name60 = `${'C'.repeat(48)}${nameSuffix}`;
    name61 = `${'C'.repeat(49)}${nameSuffix}`;
    requestBody = String(row.request_body)
      .replaceAll('<unique_name>', uniqueName)
      .replaceAll('<name_2>', minimumName)
      .replaceAll('<name_60>', name60)
      .replaceAll('<name_61>', name61)
      .replaceAll('<description_300>', 'D'.repeat(300))
      .replaceAll('<description_301>', 'D'.repeat(301));

    if (String(row.setup ?? '').includes('duplicate-category')) {
      const duplicateName = `Duplicate ${nameSuffix}`;
      const seed = await client.categoryClient.createCategory({ name: duplicateName }, { headers: setupHeaders });
      expect(seed.status()).toBe(201);
      requestBody = requestBody
        .replaceAll('<duplicate_name>', duplicateName)
        .replaceAll('<duplicate_name_lower>', duplicateName.toLowerCase());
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
        const requestData = requestBody === 'null' ? requestBody : JSON.parse(requestBody);
        const headers = requestBody === 'null'
          ? { ...requestHeaders, 'Content-Type': 'application/json' }
          : requestHeaders;
        const response = await client.categoryClient.createCategory(requestData, { headers });
        expectStatus(response, row.expected_status_code);
        expectJsonContentType(response);

        const body = await response.json();
        const expectedResponseBody = String(row.expected_response_body)
          .replaceAll('<unique_name>', uniqueName)
          .replaceAll('<name_2>', minimumName)
          .replaceAll('<name_60>', name60)
          .replaceAll('<description_300>', 'D'.repeat(300));
        const expected = JSON.parse(expectedResponseBody);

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
