export type CatalogProduct = {
  id: string;
  name: string;
  image: string;
  imageUrl: string | null;
  price: number;
  category: string;
};

export type ProductsByCategory = Record<string, CatalogProduct[]>;

export type CatalogSnapshot = {
  releaseId: string;
  updatedAt: string;
  products: ProductsByCategory;
};

export type CatalogConfig = {
  origin: string;
  tenantId: string;
};

type CurrentRelease = {
  releaseId: string;
  catalogKey: string;
};

type PublicProduct = {
  name: string;
  image: string;
  price: number;
  category: string;
};

type PublicCatalog = {
  updatedAt: string;
  releaseId: string;
  products: Record<string, PublicProduct[]>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function parseCurrentRelease(value: unknown, tenantId: string): CurrentRelease {
  if (!isRecord(value) || typeof value.releaseId !== 'string' || typeof value.catalogKey !== 'string') {
    throw new Error('Não foi possível localizar o catálogo publicado.');
  }

  const prefix = `clients/${tenantId}/releases/`;
  if (!value.catalogKey.startsWith(prefix) || !value.catalogKey.endsWith('/catalog.json')) {
    throw new Error('Não foi possível localizar o catálogo publicado.');
  }

  return { releaseId: value.releaseId, catalogKey: value.catalogKey };
}

function isPublicProduct(value: unknown): value is PublicProduct {
  return isRecord(value)
    && typeof value.name === 'string'
    && typeof value.image === 'string'
    && typeof value.price === 'number'
    && Number.isFinite(value.price)
    && typeof value.category === 'string';
}

function parsePublicCatalog(value: unknown): PublicCatalog {
  if (
    !isRecord(value)
    || typeof value.updatedAt !== 'string'
    || typeof value.releaseId !== 'string'
    || !isRecord(value.products)
  ) {
    throw new Error('Não foi possível carregar os produtos.');
  }

  const products = Object.fromEntries(
    Object.entries(value.products).map(([category, entries]) => [
      category,
      Array.isArray(entries) ? entries.filter(isPublicProduct) : [],
    ]),
  );

  return { updatedAt: value.updatedAt, releaseId: value.releaseId, products };
}

export function resolveCatalogImage(origin: string, image: string) {
  const value = image.trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;

  const base = origin.replace(/\/$/, '');
  const relativePath = value.replace(/^\/+/, '').replace(/^products\//, '');
  return `${base}/products/${relativePath}`;
}

export async function loadPublishedCatalog(
  { origin, tenantId }: CatalogConfig,
  signal?: AbortSignal,
): Promise<CatalogSnapshot> {
  const base = origin.replace(/\/$/, '');
  const currentResponse = await fetch(`${base}/clients/${tenantId}/current.json`, { signal });
  if (!currentResponse.ok) throw new Error('Não foi possível localizar o catálogo publicado.');
  const current = parseCurrentRelease(await currentResponse.json(), tenantId);

  const catalogResponse = await fetch(`${base}/${current.catalogKey}`, { signal });
  if (!catalogResponse.ok) throw new Error('Não foi possível carregar os produtos.');
  const catalog = parsePublicCatalog(await catalogResponse.json());

  return {
    releaseId: catalog.releaseId || current.releaseId,
    updatedAt: catalog.updatedAt,
    products: Object.fromEntries(
      Object.entries(catalog.products).map(([category, products]) => [
        category,
        products.map((product, index) => ({
          ...product,
          id: `${catalog.releaseId}:${category}:${index}`,
          imageUrl: resolveCatalogImage(base, product.image),
        })),
      ]),
    ),
  };
}
