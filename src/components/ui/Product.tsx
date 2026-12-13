import type { CatalogProduct } from '@/lib/catalog';

export type ProductType = CatalogProduct;

export function Product({ name, imageUrl, price, category }: ProductType) {
  const message = `Olá! Tenho interesse no ${name}.`;
  const formattedPrice = (price / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

  return (
    <article className="product-card">
      <div className="product-image-wrap">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            width={640}
            height={640}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="product-image-placeholder">Imagem em atualização</div>
        )}
      </div>
      <div className="product-content">
        <p className="product-category-name">{category}</p>
        <h3>{name}</h3>
        <strong className="product-price">{formattedPrice}</strong>
        <span>Disponibilidade sob consulta.</span>
        <a href={`https://wa.me/5584999919624?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
          Consultar no WhatsApp <b aria-hidden="true">↗</b>
        </a>
      </div>
    </article>
  );
}
