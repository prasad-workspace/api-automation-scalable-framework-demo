# Scalable API Automation Framework Design Demo

## Overview

This project is a TypeScript API automation framework built with Playwright. It keeps operation-specific test scenarios in Excel, sends requests through reusable API clients, performs assertions in the test specs, and records request/response exchanges in Allure.

The Playwright suite covers create, list, get, update, patch, and delete operations for users, categories, products, carts, and orders. Authentication is exercised as part of each protected operation's test data, keeping authorization scenarios with the endpoint they protect.

## Architecture

The diagram shows how a data row becomes an API test and how the request and response are recorded.

```mermaid
flowchart LR
  workbook["Excel workbook<br/>operation sheets"] --> mapping["testDataMapping<br/>file and sheet selection"]
  mapping --> reader["readExcelFile<br/>rows returned as JSON"]
  reader --> specs["Playwright operation specs<br/>setup, request, assertions"]
  specs --> fixture["Client fixture"]
  fixture --> manager["ClientManager<br/>lazy client resolution"]
  manager --> apiClient["Operation API client"]
  apiClient --> base["BaseClient<br/>HTTP methods and send"]
  base --> api["API under test"]
  api --> base
  specs --> assertions["Common assertion helpers<br/>and spec-level expect checks"]
  base --> logWriter["ApiLogWriter<br/>redacted exchange attachment"]
  logWriter --> allure["Allure test result"]
```

### A test from data row to response

At spec discovery, the spec reads its workbook and worksheet names from `testDataMapping`, then `readExcelFile` loads that worksheet and returns its rows as JSON. Each row registers a Playwright test using `test_name`; `test_ids` are stored as report annotations and `test_tags` become Playwright tags.

For each selected test, Playwright creates the `client` fixture and a `ClientManager` configured with that test's request context, base URL, report metadata, and log writer. The manager resolves an API client only when the spec accesses its getter, then reuses that client for the remainder of the test. A map keyed by client class prevents duplicate instances within that manager.

The case's `beforeEach` reads its row using the test-ID annotation, then prepares any requested dependency and merges that row's custom headers. Headers are passed in request options rather than stored as mutable client-wide state, so a later request can use different headers. The operation test invokes the domain client's method and performs response-specific checks beside the test behavior.

```mermaid
sequenceDiagram
  participant Runner as Playwright runner
  participant Spec as Operation spec
  participant Map as Test data mapping
  participant Reader as Excel reader
  participant Workbook as Workbook sheet
  participant Fixture as Client fixture
  participant Manager as ClientManager
  participant Domain as Domain API client
  participant Base as BaseClient
  participant API as API under test
  participant Writer as ApiLogWriter
  participant Allure as Allure result

  Runner->>Spec: Register and select test row
  Spec->>Map: Select workbook and sheet
  Spec->>Reader: readExcelFile(fileName, sheetName)
  Reader->>Workbook: Load operation rows
  Workbook-->>Reader: Cell values
  Reader-->>Spec: JSON test cases
  Runner->>Fixture: Resolve client fixture for this test
  Fixture->>Manager: Create manager with test context
  Spec->>Spec: beforeEach prepares setup and headers
  Spec->>Manager: Access the module client getter
  Manager->>Domain: Resolve or reuse client instance
  Spec->>Domain: Call operation method with body/options
  Domain->>Base: Use inherited HTTP method
  Base->>Base: Resolve URL, query and effective headers
  Base->>API: Send request
  API-->>Base: Return response
  Base->>Writer: Record request and response exchange
  Writer->>Writer: Redact secret values
  Writer->>Allure: Attach formatted JSON to current test
  Base-->>Spec: Return API response
  Spec->>Spec: Assert status, headers and response body
```

### Component responsibilities

- **Operation specs** own scenario intent, case-specific setup, request bodies, and response assertions. Common helpers cover repeated checks such as status, JSON content type, empty body, and timestamp format; field-level response expectations stay in the spec.
- **Domain API clients** expose readable endpoint methods such as `createUser` and `listUsers`. They map domain operations to paths and HTTP verbs, and accept request options such as per-call headers and query parameters.
- **`BaseClient`** centralizes URL/query resolution, case-insensitive header merging, content-type defaults, and the shared send path. It returns Playwright's response to the caller so the test can make explicit assertions.
- **`ClientManager` and the fixture** keep client construction scoped to an individual test and provide the same client access pattern to specs as the framework grows.
- **Data and utility layers** map operation specs to workbook sheets, read Excel rows, parse tags, prepare authentication when requested, and attach API exchanges to the test result.

## Framework structure

```mermaid
flowchart TB
  subgraph tests["tests/"]
    moduleSpecs["users, categories, products,<br/>carts, orders/<operation>.spec.ts"]
  end

  subgraph support["src/"]
    fixture["fixtures/<br/>client.fixture.ts"]
    manager["clients/<br/>client-manager.ts"]
    clients["clients/<br/>BaseClient and API clients"]
    assertions["assertions/<br/>common.assertions.ts"]
    data["data/<br/>test-data-mapping.ts"]
    utils["utils/<br/>Excel reader, tags, auth setup, log writer"]
    types["types/<br/>shared API types"]
  end

  workbooks["test-data/<br/>one workbook per module"]
  shared["shared/<br/>shared test types and constants"]
  allure["Allure results"]

  moduleSpecs --> fixture
  moduleSpecs --> assertions
  moduleSpecs --> data
  moduleSpecs --> utils
  workbooks --> utils
  fixture --> manager
  manager --> clients
  clients --> utils
  clients --> types
  utils --> allure
  moduleSpecs --> shared
```

| Area | Responsibility |
|---|---|
| `tests/` | Operation-specific test registration, setup, request construction, and response assertions |
| `src/clients/` | API methods per domain, client management, and shared HTTP behavior |
| `src/fixtures/` | Provides a per-test `ClientManager` to Playwright specs |
| `src/assertions/` | Reusable status, content-type, empty-body, and timestamp assertions |
| `src/data/` and `src/utils/` | Workbook mapping/reading, tag parsing, authentication setup, and Allure exchange attachments |
| `test-data/` | Excel workbooks containing operation-specific cases |

## Test data for API testing

Each module has a workbook under `test-data/` with a worksheet for each operation. For example, `users.xlsx`, `categories.xlsx`, `products.xlsx`, `carts.xlsx`, and `orders.xlsx` each contain create, list, get, update, patch, and delete sheets. `src/data/test-data-mapping.ts` maps each spec to its workbook and sheet; the shared `readExcelFile(fileName, sheetName)` utility converts rows into JSON objects for the specs.

Common columns keep the cases traceable and executable:

| Columns | Purpose |
|---|---|
| `test_ids`, `test_tags`, `test_name` | Identify, categorize, and name the case. The test ID is also added to Allure as metadata. |
| `setup`, `headers` | Request prerequisites and per-case custom headers, including authentication variations. |
| Operation inputs | Request body for create/update/patch, entity IDs for get/delete, or list filters and pagination values. |
| `expected_status_code`, `expected_response_body` | Expected HTTP result and exact response body for the case. |

This format supports success, validation, boundary, and authentication scenarios without duplicating test logic. Setup dependencies are handled in `beforeEach`; each test spec makes the request and keeps its assertions next to the behavior being checked. Stable response content is compared with `toEqual`; generated identifiers and timestamps are checked with Playwright matchers and the shared timestamp assertion.

Tags are comma-separated values in Excel and are available for filtering with Playwright: `smoke`, `sanity`, `regression`, `auth`, `negative`, and `boundary`.

## Allure reporting

`BaseClient.send()` sends each exchange to `ApiLogWriter`, which creates a readable JSON attachment on the current test result. A successful exchange records the resolved URL, HTTP method, effective request headers, request body, response status and status text, response headers, and response body. If the request fails before a response is available, the attachment records the request and transport error instead. The API response is still returned to the spec; the log writer does not replace test assertions.

Redaction runs on the structured exchange before it is attached. Nested fields with names containing `password`, `authorization`, `token`, or `secret`, or API-key name variants (`api_key`, `api-key`, and `apikey`), are replaced with `[REDACTED]`. Sensitive header values are also redacted for `Authorization`, `Proxy-Authorization`, `Cookie`, `Set-Cookie`, and `X-API-Key`, regardless of header-name casing. Ordinary fields such as names and email addresses remain visible in the attachment to support debugging, so use non-production test data.

The reporter setting `reportMatchers: false` hides Playwright's automatic `expect` steps in the Allure timeline; it does not disable assertions or assertion failures. Expand an `API <METHOD> exchange` attachment to inspect the request and response log for that test. If attaching a log fails, the logger suppresses that attachment error so it does not mask the API result or test assertion.

![Allure report showing operation suites, test results, and an API exchange attachment](docs/assets/allure-report-overview.png)

## Scaling and maintenance

- Separate specs by operation keep test intent focused and make failures easier to locate.
- Domain clients build on `BaseClient`, so shared request handling is implemented once while API methods stay discoverable by domain.
- Excel sheets hold scenario variation and expected outcomes; mapping and one reader keep data access consistent.
- Shared assertions and logging reduce repetition while spec-level body checks remain explicit.
- To extend coverage, add an operation spec and worksheet, map them in `testDataMapping`, and expose the operation through its domain client.

## Run checks and reports

Install dependencies with `npm ci`, then use:

| Command | Purpose |
|---|---|
| `npm run typecheck` | Check TypeScript types |
| `npm test` | Run the API automation suite |
| `npm test -- --grep @smoke` | Run smoke-tagged cases |
| `npm test -- --grep @auth` | Run authentication-tagged cases |
| `npm run report:allure` | Generate the Allure report from the latest test results |
| `npm run open:allure` | Open the generated Allure report |

Additional API behavior and response contracts are documented in [`docs/`](docs/).
