'use client';

import { useState } from 'react';
import { CloseCircle, SearchNormal1 } from 'iconsax-react';

import { useModal } from '@/app/contexts/ModalContext';
import { usePublishedCatalog } from '@/hooks/usePublishedCatalog';
import CategoriesSection from '@/components/ui/CategoriesSection';
import Modal from '@/components/ui/Modal';
import { Product } from '@/components/ui/Product';

const catalogOrigin = process.env.NEXT_PUBLIC_CATALOG_ORIGIN;
const catalogTenant = process.env.NEXT_PUBLIC_CATALOG_TENANT;
const catalogConfig = catalogOrigin && catalogTenant
  ? { origin: catalogOrigin, tenantId: catalogTenant }
  : null;

export default function CatalogExperience() {
  const { openModal, setOpenModal } = useModal();
  const [searchInput, setSearchInput] = useState('');
  const { snapshot, loading, refreshing, error, retry } = usePublishedCatalog(catalogConfig);
  const products = snapshot?.products ?? {};
  const allProducts = Object.values(products).flat();
  const filteredProducts = allProducts.filter((item) =>
    item.name.toLowerCase().includes(searchInput.toLowerCase()),
  );

  return (
    <>
      <CategoriesSection
        title="ENCONTRE A SUA"
        description="PRÓXIMA ESCOLHA."
        products={products}
        loading={loading}
        refreshing={refreshing}
        error={error}
        onRetry={() => void retry()}
      />
      <Modal isOpen={openModal}>
        <div className="search-modal-header">
          <button
            aria-label="Fechar busca"
            onClick={() => {
              setOpenModal(false);
              setSearchInput('');
            }}
          >
            <CloseCircle variant="Linear" />
          </button>
          <label>
            <SearchNormal1 variant="Linear" />
            <input
              autoFocus
              type="search"
              placeholder="Pesquisar produtos..."
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </label>
        </div>
        <div className="search-results">
          {filteredProducts.length
            ? filteredProducts.map((item) => <Product key={item.id} {...item} />)
            : <p>Nenhum produto encontrado.</p>}
        </div>
      </Modal>
    </>
  );
}
