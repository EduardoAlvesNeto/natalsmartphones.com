import { ProductType, Product } from './Product';

type ProductsByCategory = Record<string, ProductType[]>;

interface CategoriesType {
  title: string;
  description: string;
  products: ProductsByCategory;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRetry: () => void;
}

export default function CategoriesSection({
  title,
  description,
  products,
  loading,
  refreshing,
  error,
  onRetry,
}: CategoriesType) {
  const categories = Object.entries(products).filter(([, items]) => items.length > 0);
  const hasProducts = categories.length > 0;

  return (
    <section className="showcase" id="vitrine">
      <div className="section-heading"><p className="eyebrow"><i /> PRODUTOS SELECIONADOS</p><h2>{title}<br /><em>{description}</em></h2></div>
      {loading && !hasProducts && (
        <div className="catalog-state" role="status">Carregando produtos publicados...</div>
      )}
      {error && !hasProducts && (
        <div className="catalog-state" role="alert">
          <p>{error}</p>
          <button className="catalog-retry" type="button" onClick={onRetry}>Tentar novamente</button>
        </div>
      )}
      {!loading && !error && !hasProducts && (
        <div className="catalog-state">Novos produtos serão publicados em breve.</div>
      )}
      {refreshing && hasProducts && (
        <p className="catalog-refreshing" role="status">Atualizando produtos...</p>
      )}
      {error && hasProducts && (
        <div className="catalog-refreshing catalog-warning" role="alert">
          <span>{error} Os produtos anteriores continuam disponíveis.</span>
          <button className="catalog-retry" type="button" onClick={onRetry}>Tentar novamente</button>
        </div>
      )}
      {categories.map(([categoryName, items]) => (
        <section className="product-category" key={categoryName}>
          <div className="category-intro"><p>ESCOLHAS NATAL</p><h3>{categoryName}</h3><span>Produtos selecionados para acompanhar o seu ritmo.</span></div>
          <div className="product-grid">{items.map((item) => <Product key={item.id} {...item} />)}</div>
        </section>
      ))}
    </section>
  );
}
