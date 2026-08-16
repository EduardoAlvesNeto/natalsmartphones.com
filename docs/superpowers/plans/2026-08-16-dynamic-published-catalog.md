# Dynamic Published Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar a integração da vitrine Natal Smartphones com o release público ativo em `cdn.marvora.com.br`, incluindo atualização automática, imagens, preços e estados resilientes.

**Architecture:** Um loader independente de React valida `current.json`, segue apenas releases do tenant configurado e normaliza o catálogo. Um hook cliente gerencia carregamento, retry, polling e preservação do último resultado; os componentes apenas renderizam os estados e produtos normalizados.

**Tech Stack:** Next.js 16 com exportação estática, React 19, TypeScript 5, Cloudflare R2/CDN.

**Spec:** `docs/superpowers/specs/2026-08-16-dynamic-published-catalog-design.md`

## Global Constraints

- Não criar testes automatizados novos, conforme instrução explícita do usuário.
- Preservar todas as alterações não commitadas existentes e não reverter arquivos fora do escopo.
- Trabalhar no `main` atual conforme autorização do usuário, pois a integração parcial existe apenas no worktree sujo.
- Manter `output: 'export'`.
- Usar exatamente `https://cdn.marvora.com.br` e tenant `natalsmartphones`.
- Não fixar uma URL de release versionada.
- Não criar projeto de hospedagem nem registro DNS sem autorização adicional.

---

### Task 1: Configuração e loader público robusto

**Files:**
- Create: `/home/edubuntu/www/natalsmartphones.com/.env.local`
- Modify: `/home/edubuntu/www/natalsmartphones.com/src/lib/catalog.ts`

**Interfaces:**
- Consumes: `NEXT_PUBLIC_CATALOG_ORIGIN`, `NEXT_PUBLIC_CATALOG_TENANT`, `AbortSignal` opcional.
- Produces: `CatalogSnapshot`, `loadPublishedCatalog(config, signal)` e `resolveCatalogImage(origin, image)`.

- [ ] **Step 1: Configurar origem e tenant públicos**

```dotenv
NEXT_PUBLIC_CATALOG_ORIGIN=https://cdn.marvora.com.br
NEXT_PUBLIC_CATALOG_TENANT=natalsmartphones
```

- [ ] **Step 2: Definir snapshot e produto normalizado**

```ts
export type CatalogProduct = {
  id: string;
  name: string;
  image: string;
  imageUrl: string | null;
  price: number;
  category: string;
};

export type CatalogSnapshot = {
  releaseId: string;
  updatedAt: string;
  products: Record<string, CatalogProduct[]>;
};
```

- [ ] **Step 3: Validar o ponteiro público**

Buscar `${origin}/clients/${tenantId}/current.json` com `{ cache: 'no-store', signal }`, exigir `releaseId` e `catalogKey` e aceitar somente chaves iniciadas por `clients/${tenantId}/releases/` e terminadas em `/catalog.json`.

- [ ] **Step 4: Validar e normalizar o catálogo**

Exigir `products` como objeto, ignorar entradas malformadas individualmente, gerar ID `${releaseId}:${category}:${index}` e resolver imagens relativas como `${origin}/products/${image}`.

- [ ] **Step 5: Verificar o contrato real**

Run: consultas HTTP a `current.json` e ao `catalogKey` retornado.  
Expected: ambos `200`, tenant `natalsmartphones` e produto “Iphone 17 Pro Max”.

### Task 2: Ciclo de vida do catálogo no navegador

**Files:**
- Create: `/home/edubuntu/www/natalsmartphones.com/src/hooks/usePublishedCatalog.ts`

**Interfaces:**
- Consumes: `CatalogConfig = { origin: string; tenantId: string } | null`.
- Produces: `{ snapshot, loading, refreshing, error, retry }`.

- [ ] **Step 1: Implementar carregamento cancelável**

Criar um `AbortController` por chamada, ignorar `AbortError`, substituir snapshot somente em sucesso e manter snapshot anterior em falha.

- [ ] **Step 2: Implementar retry estável**

Expor `retry(): void` por `useCallback`; retry limpa erro, marca loading apenas sem snapshot e marca refreshing quando já existem produtos.

- [ ] **Step 3: Implementar atualização moderada**

Registrar intervalo de 60 segundos e listener `visibilitychange`; atualizar imediatamente quando `document.visibilityState === 'visible'`. Limpar intervalo, listener e request ao desmontar.

- [ ] **Step 4: Tratar configuração ausente**

Sem `origin` ou `tenantId`, não realizar fetch e devolver “Catálogo indisponível no momento.”.

### Task 3: Estados da vitrine, imagens e preço

**Files:**
- Modify: `/home/edubuntu/www/natalsmartphones.com/src/app/page.tsx`
- Modify: `/home/edubuntu/www/natalsmartphones.com/src/components/ui/CategoriesSection.tsx`
- Modify: `/home/edubuntu/www/natalsmartphones.com/src/components/ui/Product.tsx`
- Modify: `/home/edubuntu/www/natalsmartphones.com/src/app/globals.css`

**Interfaces:**
- Consumes: estado de `usePublishedCatalog` e `CatalogProduct` normalizado.
- Produces: página completa durante todos os estados, retry acessível e cards com imagem/preço publicados.

- [ ] **Step 1: Manter o shell sempre montado**

Remover retornos antecipados de erro/carregamento em `page.tsx`; renderizar Header, Hero, diferenciais, contato e Footer independentemente do catálogo.

- [ ] **Step 2: Passar estados para `CategoriesSection`**

```ts
type CategoriesProps = {
  products: ProductsByCategory;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRetry: () => void;
};
```

Renderizar carregamento inicial, erro com botão, catálogo vazio, aviso discreto sobre falha de atualização e indicador de atualização sem remover cards existentes.

- [ ] **Step 3: Exibir imagem normalizada e placeholder**

`Product` usa `imageUrl` diretamente. Se for `null`, renderiza um bloco com o texto “Imagem em atualização” sem `<img src="">`.

- [ ] **Step 4: Formatar e exibir preço**

```ts
const formattedPrice = (price / 100).toLocaleString('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});
```

Exibir preço antes da disponibilidade e manter CTA do WhatsApp.

- [ ] **Step 5: Manter busca baseada no último snapshot**

Usar `Object.values(snapshot?.products ?? {}).flat()`; uma atualização ou falha transitória não fecha o modal nem apaga a consulta digitada.

- [ ] **Step 6: Adicionar estilos de estado coerentes**

Criar classes `.catalog-state`, `.catalog-retry`, `.catalog-refreshing` e `.product-image-placeholder` seguindo cores, bordas e tipografia existentes, incluindo foco visível no botão.

### Task 4: Verificação e entrega local

**Files:**
- Generated: `/home/edubuntu/www/natalsmartphones.com/out/**`

**Interfaces:**
- Consumes: implementação completa e variáveis públicas.
- Produces: exportação estática pronta para hospedagem.

- [ ] **Step 1: Executar lint**

Run: `rtk npm run lint`  
Expected: exit code 0.

- [ ] **Step 2: Executar build**

Run: `rtk npm run build`  
Expected: exportação estática concluída e `out/` gerado.

- [ ] **Step 3: Confirmar configuração embutida**

Pesquisar `out/` por `cdn.marvora.com.br`, `natalsmartphones` e ausência da URL versionada fornecida.  
Expected: origem e tenant presentes; release específico ausente.

- [ ] **Step 4: Preservar o worktree**

Comparar `git status --short` com o baseline, confirmar que arquivos fora do plano não foram alterados por esta implementação e não criar commit contendo mudanças anteriores do usuário.

- [ ] **Step 5: Relatar hospedagem indisponível**

Registrar que `natalsmartphones.com` não resolve DNS e não existe projeto correspondente entre os Cloudflare Pages autenticados; solicitar autorização separada antes de criar projeto ou domínio.
