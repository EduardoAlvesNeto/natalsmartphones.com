# Storefront Efficiency and Resilience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reduce unnecessary catalog/R2 work, improve storefront loading, make image caching durable, and harden the admin build while keeping both Next.js applications fully static.

**Architecture:** The storefront remains a Next.js static export whose server-rendered page composes small client islands for the header and catalog experience. Catalog freshness is managed in the browser with a five-minute stale window; the administrative path continues to use Lambda Function URLs, DynamoDB, and R2, with immutable image metadata added consistently at signing and upload time.

**Tech Stack:** Next.js 16, React 19, TypeScript, Vitest, Testing Library, AWS Lambda, Serverless Framework, Cloudflare R2.

**Spec:** `docs/superpowers/specs/2026-08-16-storefront-efficiency-and-resilience-design.md`

> **Execution override (2026-08-16):** the user explicitly requested no automated tests. Skip every test dependency, test file, test command, and RED/GREEN step below. Implement the production changes directly and verify only with TypeScript, lint, static Next.js builds, Serverless packaging, artifact inspection, and diff review.

## Global Constraints

- Keep `output: 'export'` in both `natalsmartphones.com/next.config.ts` and `admin.marvora.com.br/next.config.ts`.
- Both Next.js builds must generate `out/index.html` without SSR, ISR, API Routes, Server Actions, or runtime Node requirements.
- Preserve the public catalog contract and the current visual copy, prices, categories, WhatsApp links, and error states.
- Do not apply DNS or Cloudflare account changes; document the required Cache Rules only.
- Preserve every pre-existing uncommitted change and avoid staging unrelated files.
- Do not commit implementation changes in the dirty storefront worktree; several required files already contain user changes, so completion is handed off as a verified working tree diff.
- `admin.marvora.com.br` and `lambdas/MarvoraLambda` are not Git repositories in this workspace; verify their diffs by file inspection and report their changes separately.

---

## File Structure

```text
natalsmartphones.com/
  package.json                              Vitest script and development dependencies
  package-lock.json                         resolved test dependencies
  vitest.config.ts                          jsdom test environment and alias
  src/test/setup.ts                         Testing Library DOM matchers
  src/app/page.tsx                          static page composition
  src/components/CatalogExperience.tsx      client-only catalog, search and modal state
  src/components/ui/Product.tsx             lazy product imagery
  src/components/ui/Product.test.tsx        product image behavior
  src/components/CatalogExperience.test.tsx client-island behavior
  src/hooks/usePublishedCatalog.ts           five-minute freshness policy
  src/hooks/usePublishedCatalog.test.tsx     timer and visibility behavior
  src/lib/catalog.ts                         browser-cache-compatible pointer request
  src/lib/catalog.test.ts                    catalog request behavior
  README.md                                  static deployment and Cloudflare cache rules

lambdas/MarvoraLambda/
  src/lib/image-upload.ts                    immutable R2 upload input builder
  src/generateImagesUrls.ts                  signs immutable image uploads
  test/image-upload.test.ts                  R2 input behavior
  test/serverless-config.test.ts             log-retention regression test
  serverless.yml                             30-day Lambda log retention
  tsconfig.json                              production-only typecheck scope

admin.marvora.com.br/
  package.json                               Vitest script and dependency
  package-lock.json                          resolved test dependency
  next.config.ts                             strict static-export build
  src/lib/api.ts                             non-optional typed JSON response contract
  src/lib/upload-product-image.ts            signed image PUT helper
  src/lib/upload-product-image.test.ts        immutable upload headers and errors
  src/components/hooks/useVerifyToken.tsx     typed session response
  src/components/hooks/useUploadCreatedImages.tsx uses the upload helper
```

### Task 1: Add storefront test infrastructure and catalog freshness policy

**Files:**
- Modify: `natalsmartphones.com/package.json`
- Modify: `natalsmartphones.com/package-lock.json`
- Create: `natalsmartphones.com/vitest.config.ts`
- Create: `natalsmartphones.com/src/hooks/usePublishedCatalog.test.tsx`
- Create: `natalsmartphones.com/src/lib/catalog.test.ts`
- Modify: `natalsmartphones.com/src/hooks/usePublishedCatalog.ts`
- Modify: `natalsmartphones.com/src/lib/catalog.ts`

**Interfaces:**
- Produces: `CATALOG_REFRESH_MS = 300_000` from `src/hooks/usePublishedCatalog.ts`.
- Preserves: `usePublishedCatalog(config: CatalogConfig | null)` return shape.
- Preserves: `loadPublishedCatalog(config, signal?)` public contract.

- [ ] **Step 1: Install the storefront test dependencies and add the test script**

Run from `natalsmartphones.com`:

```bash
rtk npm install --save-dev vitest@^4.0.18 jsdom@^27.0.0 @testing-library/react@^16.3.0 @testing-library/jest-dom@^6.9.0
```

Add `"test": "vitest run"` to `scripts` and create:

```ts
// vitest.config.ts
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] },
});
```

Create the matcher setup:

```ts
// src/test/setup.ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 2: Write failing tests for five-minute refresh and visibility freshness**

In `src/hooks/usePublishedCatalog.test.tsx`, mock `loadPublishedCatalog`, use `renderHook`, `act`, fake timers, and a mutable getter for `document.visibilityState`. Cover these assertions independently:

```ts
expect(loadPublishedCatalog).toHaveBeenCalledTimes(1);
await act(() => vi.advanceTimersByTimeAsync(299_999));
expect(loadPublishedCatalog).toHaveBeenCalledTimes(1);
await act(() => vi.advanceTimersByTimeAsync(1));
expect(loadPublishedCatalog).toHaveBeenCalledTimes(2);
```

For visibility, hide the document before advancing time so the interval does not fetch, dispatch `visibilitychange`, and assert that four-minute-old data stays at one call while five-minute-old data reaches two calls.

- [ ] **Step 3: Run the hook tests and verify RED**

Run:

```bash
rtk npm test -- src/hooks/usePublishedCatalog.test.tsx
```

Expected: FAIL because the current interval is `60_000` and visibility always refreshes.

- [ ] **Step 4: Implement the freshness policy**

Export `CATALOG_REFRESH_MS`, add `lastSuccessAtRef`, assign `Date.now()` only after `loadPublishedCatalog` resolves, change the interval to `300_000`, and use this guard for visibility:

```ts
const isStale = () => Date.now() - lastSuccessAtRef.current >= CATALOG_REFRESH_MS;
const refreshWhenVisible = () => {
  if (document.visibilityState === 'visible' && isStale()) void retry();
};
```

Initialize `lastSuccessAtRef` to `Number.NEGATIVE_INFINITY` so returning before the first successful load may retry.

- [ ] **Step 5: Run the hook tests and verify GREEN**

Run:

```bash
rtk npm test -- src/hooks/usePublishedCatalog.test.tsx
```

Expected: PASS with all timer and visibility assertions.

- [ ] **Step 6: Write a failing request-cache test**

In `src/lib/catalog.test.ts`, stub two successful `fetch` responses, call `loadPublishedCatalog`, and assert that the first call's init contains the signal but does not contain a `cache: 'no-store'` property:

```ts
expect(fetchMock.mock.calls[0][1]).not.toHaveProperty('cache');
```

- [ ] **Step 7: Run the catalog test and verify RED**

Run:

```bash
rtk npm test -- src/lib/catalog.test.ts
```

Expected: FAIL because the pointer request currently sets `cache: 'no-store'`.

- [ ] **Step 8: Remove the `no-store` override and verify GREEN**

Keep the abort signal but change the call to:

```ts
const currentResponse = await fetch(`${base}/clients/${tenantId}/current.json`, { signal });
```

Run:

```bash
rtk npm test -- src/lib/catalog.test.ts src/hooks/usePublishedCatalog.test.tsx
```

Expected: PASS.

- [ ] **Step 9: Inspect the Task 1 diff without staging it**

```bash
rtk git diff --check
rtk git status --short
```

Expected: no whitespace errors; pre-existing modifications remain present and unstaged.

### Task 2: Isolate the catalog client island and optimize product images

**Files:**
- Create: `natalsmartphones.com/src/components/CatalogExperience.tsx`
- Create: `natalsmartphones.com/src/components/CatalogExperience.test.tsx`
- Modify: `natalsmartphones.com/src/app/page.tsx`
- Modify: `natalsmartphones.com/src/components/ui/Product.tsx`
- Create: `natalsmartphones.com/src/components/ui/Product.test.tsx`

**Interfaces:**
- Produces: default `CatalogExperience()` client component.
- Consumes: existing `usePublishedCatalog`, `useModal`, `CategoriesSection`, `Modal`, and `Product` interfaces without changing them.

- [ ] **Step 1: Write a failing product-image test**

Render `Product` with a valid `imageUrl` and assert:

```ts
expect(screen.getByRole('img', { name: 'iPhone 17 Pro Max' })).toHaveAttribute('loading', 'lazy');
expect(screen.getByRole('img', { name: 'iPhone 17 Pro Max' })).toHaveAttribute('decoding', 'async');
expect(screen.getByRole('img', { name: 'iPhone 17 Pro Max' })).toHaveAttribute('width', '640');
expect(screen.getByRole('img', { name: 'iPhone 17 Pro Max' })).toHaveAttribute('height', '640');
```

- [ ] **Step 2: Run the product test and verify RED**

Run:

```bash
rtk npm test -- src/components/ui/Product.test.tsx
```

Expected: FAIL because those attributes do not exist.

- [ ] **Step 3: Add intrinsic and deferred image attributes**

Change the image to:

```tsx
<img
  src={imageUrl}
  alt={name}
  width={640}
  height={640}
  loading="lazy"
  decoding="async"
/>
```

Run the targeted test and expect PASS.

- [ ] **Step 4: Write a failing client-island test**

Create `CatalogExperience.test.tsx`, mock `usePublishedCatalog` with one product, wrap `<Header />` and the component in `ModalProvider`, render them, click the existing `Buscar` trigger, and assert that the category product and search input remain reachable. The first import must target `@/components/CatalogExperience`.

- [ ] **Step 5: Run the client-island test and verify RED**

Run:

```bash
rtk npm test -- src/components/CatalogExperience.test.tsx
```

Expected: FAIL because `CatalogExperience.tsx` does not exist.

- [ ] **Step 6: Extract catalog, search, and modal state**

Move the stateful catalog/search/modal portion currently in `page.tsx` into `src/components/CatalogExperience.tsx` with `'use client'`. Its top-level output must contain `CategoriesSection` followed by the existing `Modal`. Keep the same configuration variables, search filtering, close behavior, loading/error behavior, and product keys.

Remove `'use client'`, React state imports, icons, catalog hook, modal hook, search modal markup, and catalog environment parsing from `page.tsx`. Import and render `<CatalogExperience />` between the trust bar and `<ContactUsSection />`.

- [ ] **Step 7: Verify behavior and static export**

Run:

```bash
rtk npm test -- src/components/CatalogExperience.test.tsx src/components/ui/Product.test.tsx
rtk npm run lint
rtk npm run build
rtk test -f out/index.html
```

Expected: tests and lint pass, `next build` reports static output, and `out/index.html` exists.

- [ ] **Step 8: Inspect the Task 2 diff without staging it**

```bash
rtk git diff --check
rtk git status --short
```

Expected: no whitespace errors and no staged implementation files.

### Task 3: Sign immutable R2 images and retain Lambda logs for 30 days

**Files:**
- Create: `lambdas/MarvoraLambda/src/lib/image-upload.ts`
- Create: `lambdas/MarvoraLambda/test/image-upload.test.ts`
- Create: `lambdas/MarvoraLambda/test/serverless-config.test.ts`
- Modify: `lambdas/MarvoraLambda/src/generateImagesUrls.ts`
- Modify: `lambdas/MarvoraLambda/serverless.yml`
- Modify: `lambdas/MarvoraLambda/tsconfig.json`

**Interfaces:**
- Produces: `IMMUTABLE_IMAGE_CACHE_CONTROL` and `createImageUploadInput(bucket, key, contentType)`.
- Preserves: image-upload URL response `{ urls: Array<{ clientId; url; key }> }`.

- [ ] **Step 1: Write a failing pure input-builder test**

Create `test/image-upload.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createImageUploadInput, IMMUTABLE_IMAGE_CACHE_CONTROL } from '../src/lib/image-upload';

describe('createImageUploadInput', () => {
  it('marks UUID product images immutable for one year', () => {
    expect(createImageUploadInput('marvora', 'products/natal/id.webp', 'image/webp')).toEqual({
      Bucket: 'marvora',
      Key: 'products/natal/id.webp',
      ContentType: 'image/webp',
      CacheControl: IMMUTABLE_IMAGE_CACHE_CONTROL,
    });
  });
});
```

- [ ] **Step 2: Run the input-builder test and verify RED**

Run from `lambdas/MarvoraLambda`:

```bash
rtk npm test -- test/image-upload.test.ts
```

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement and consume the immutable input builder**

Create:

```ts
import type { PutObjectCommandInput } from '@aws-sdk/client-s3';

export const IMMUTABLE_IMAGE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

export function createImageUploadInput(
  bucket: string,
  key: string,
  contentType: 'image/jpeg' | 'image/webp',
): PutObjectCommandInput {
  return { Bucket: bucket, Key: key, ContentType: contentType, CacheControl: IMMUTABLE_IMAGE_CACHE_CONTROL };
}
```

In `generateImagesUrls.ts`, construct `new PutObjectCommand(createImageUploadInput(r2Bucket, objectKey, image.type))`.

- [ ] **Step 4: Run the image test and full Lambda tests**

```bash
rtk npm test -- test/image-upload.test.ts
rtk npm test
```

Expected: all tests pass.

- [ ] **Step 5: Write a failing retention regression test**

Read `serverless.yml` using `node:fs` and assert that the provider block contains `logRetentionInDays: 30`. Run:

```bash
rtk npm test -- test/serverless-config.test.ts
```

Expected: FAIL because retention is not configured.

- [ ] **Step 6: Add provider-level retention and production typecheck scope**

Under `provider`, add:

```yaml
  logRetentionInDays: 30
```

In `tsconfig.json`, add `"include": ["src/**/*.ts"]` so `rtk npx tsc --noEmit` verifies production source while Vitest compiles tests separately.

- [ ] **Step 7: Verify Lambda configuration and types**

```bash
rtk npm test
rtk npx tsc --noEmit
rtk npx serverless package --stage prod
```

Expected: tests and typecheck pass, and Serverless packages all six functions with the retention property in the generated CloudFormation template. Do not deploy.

### Task 4: Send immutable upload headers and enforce strict admin static builds

**Files:**
- Modify: `admin.marvora.com.br/package.json`
- Modify: `admin.marvora.com.br/package-lock.json`
- Create: `admin.marvora.com.br/src/lib/upload-product-image.ts`
- Create: `admin.marvora.com.br/src/lib/upload-product-image.test.ts`
- Modify: `admin.marvora.com.br/src/components/hooks/useUploadCreatedImages.tsx`
- Modify: `admin.marvora.com.br/src/lib/api.ts`
- Modify: `admin.marvora.com.br/src/components/hooks/useVerifyToken.tsx`
- Modify: `admin.marvora.com.br/next.config.ts`

**Interfaces:**
- Produces: `uploadProductImage(url: string, file: File, fetcher?: typeof fetch): Promise<void>`.
- Produces: typed `SessionResponse` use in `useVerifyToken`.
- Preserves: `output: 'export'`, `trailingSlash: true`, and `images.unoptimized: true`.

- [ ] **Step 1: Install Vitest and add the admin test script**

Run from `admin.marvora.com.br`:

```bash
rtk npm install --save-dev vitest@^4.0.18
```

Add `"test": "vitest run"` to `scripts`.

- [ ] **Step 2: Write failing tests for the signed image PUT**

Create a `File`, inject a `vi.fn()` fetcher returning `{ ok: true }`, call `uploadProductImage`, and assert its request has method `PUT`, the file as body, and these exact headers:

```ts
{
  'Content-Type': 'image/webp',
  'Cache-Control': 'public, max-age=31536000, immutable',
}
```

Add a second test whose fetcher returns `{ ok: false }` and assert rejection with `Não foi possível enviar a imagem`.

- [ ] **Step 3: Run the helper tests and verify RED**

```bash
rtk npm test -- src/lib/upload-product-image.test.ts
```

Expected: FAIL because the helper does not exist.

- [ ] **Step 4: Implement the upload helper and use it from the hook**

Export the same immutable cache-control string used by Lambda and implement the injected fetch call. Replace the inline `fetch` block in `useUploadCreatedImages.tsx` with:

```ts
await uploadProductImage(presigned.url, product.imageFile);
```

Wrap a helper rejection at the hook boundary with the existing product-specific message so UI copy remains `Não foi possível enviar a imagem de ${product.name}`.

- [ ] **Step 5: Run the admin helper tests and verify GREEN**

```bash
rtk npm test -- src/lib/upload-product-image.test.ts
```

Expected: both success-header and failure tests pass.

- [ ] **Step 6: Use the current typecheck failures as RED for strict builds**

Run:

```bash
rtk npx tsc --noEmit --pretty false
```

Expected before fixes: 11 errors in `dashboard/layout.tsx`, `useProducts.tsx`, `usePublishCatalog.tsx`, and `useUploadCreatedImages.tsx`, caused by unknown or possibly undefined API responses.

- [ ] **Step 7: Make authenticated JSON results explicit and type the session**

Declare `authenticatedJson<T>(...): Promise<T>`. Return `undefined as T` only for HTTP 204 and return `response.json() as Promise<T>` otherwise. In `useVerifyToken.tsx`, define and pass:

```ts
type SessionResponse = {
  exp: number;
  username: string;
  email: string;
  image: string;
  tenantId: string;
  role: 'owner' | 'editor' | 'viewer';
};

return authenticatedJson<SessionResponse>(apiUrls.session(), token, { ... });
```

This removes the undefined/unknown branches from all four current error locations without changing HTTP behavior.

- [ ] **Step 8: Remove ignored build errors without changing static-export settings**

Delete only:

```ts
typescript: {
  ignoreBuildErrors: true,
},
```

Keep `output: 'export'`, `trailingSlash`, remote image configuration, `unoptimized`, and development origins unchanged.

- [ ] **Step 9: Verify strict admin types, tests, lint, and export**

```bash
rtk npx tsc --noEmit --pretty false
rtk npm test
rtk npm run lint
rtk npm run build
rtk test -f out/index.html
```

Expected: no type errors, tests and lint pass, Next reports a static export, and `out/index.html` exists.

### Task 5: Document cache rules and perform cross-project verification

**Files:**
- Modify: `natalsmartphones.com/README.md`

**Interfaces:**
- Documents: static deployment, public environment variables, Cloudflare cache paths, TTLs, Smart Tiered Cache, and `CF-Cache-Status` validation.

- [ ] **Step 1: Add static publication instructions**

Document `npm install`, `npm run build`, publication of the entire `out/` directory, and the two public build variables:

```dotenv
NEXT_PUBLIC_CATALOG_ORIGIN=https://cdn.marvora.com.br
NEXT_PUBLIC_CATALOG_TENANT=natalsmartphones
```

State explicitly that no Next.js server is required in production.

- [ ] **Step 2: Add the three Cloudflare Cache Rules**

Document the exact paths and Edge TTLs from the spec, Smart Tiered Cache, and a two-request validation using:

```bash
rtk curl -I https://cdn.marvora.com.br/products/<object-key>
```

The first response may be `MISS`; the second must be `HIT` after the external rule is applied. Clarify that this repository does not apply the rules.

- [ ] **Step 3: Run fresh full verification in all projects**

Storefront:

```bash
rtk npm test
rtk npm run lint
rtk npm run build
rtk test -f out/index.html
```

Lambda:

```bash
rtk npm test
rtk npx tsc --noEmit
rtk npx serverless package --stage prod
```

Admin:

```bash
rtk npm test
rtk npm run lint
rtk npm run build
rtk test -f out/index.html
```

- [ ] **Step 4: Inspect static-export configuration and generated artifacts**

```bash
rtk rg -n "output: 'export'" natalsmartphones.com/next.config.ts admin.marvora.com.br/next.config.ts
rtk ls -lh natalsmartphones.com/out/index.html admin.marvora.com.br/out/index.html
```

Expected: both configurations retain `output: 'export'` and both entry files exist.

- [ ] **Step 5: Review repository state without committing overlapping user work**

From `natalsmartphones.com`, run:

```bash
rtk git diff --check
rtk git status --short
rtk git diff --stat
```

Do not stage or commit implementation files because required files overlap the user's existing uncommitted work. Report the exact changed files under `admin.marvora.com.br` and `lambdas/MarvoraLambda`, since those directories have no Git metadata in this workspace.
