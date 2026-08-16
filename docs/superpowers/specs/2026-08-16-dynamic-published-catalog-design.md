# Catálogo publicado dinâmico da Natal Smartphones

**Data:** 2026-08-16  
**Status:** aprovado para planejamento

## Contexto

A vitrine possui uma integração parcial que busca `current.json` e o `catalog.json` apontado por ele, mas ainda não tem configuração local, estados de carregamento/erro integrados ao layout, atualização periódica nem origem correta para as imagens.

O catálogo público válido está em `https://cdn.marvora.com.br`, no tenant `natalsmartphones`. O ponteiro `clients/natalsmartphones/current.json` responde com o release ativo e o catálogo contém produtos agrupados por categoria, preços em centavos e imagens relativas a `products/`.

O worktree já contém alterações não commitadas. A implementação deve preservá-las e modificar somente os arquivos necessários para completar a integração.

## Objetivos

- Consumir sempre o release indicado por `current.json`, sem fixar uma versão específica.
- Exibir novas publicações sem exigir rebuild ou novo deploy da vitrine.
- Resolver corretamente imagens relativas pelo CDN Marvora.
- Exibir preços publicados formatados em reais.
- Manter a estrutura visual da página durante carregamento e falhas.
- Permitir nova tentativa manual e atualização automática moderada.
- Preservar o formato estático `output: 'export'`.

## Fora do escopo

- Alterar o contrato gerado pela Lambda de publicação.
- Consultar DynamoDB ou uma API autenticada pela vitrine.
- Adicionar carrinho, checkout ou controle de estoque.
- Manter os produtos locais antigos como fallback.
- Criar testes automatizados novos, conforme solicitação explícita do usuário.

## Configuração

A build da vitrine utilizará:

```dotenv
NEXT_PUBLIC_CATALOG_ORIGIN=https://cdn.marvora.com.br
NEXT_PUBLIC_CATALOG_TENANT=natalsmartphones
```

Essas variáveis são públicas por definição e não contêm credenciais. A ausência de qualquer uma delas produz um estado de erro acionável, sem tentar um domínio alternativo.

## Contrato consumido

Ponteiro público:

```ts
type CurrentRelease = {
  releaseId: string;
  catalogKey: string;
};
```

Catálogo público:

```ts
type PublicCatalog = {
  updatedAt: string;
  releaseId: string;
  products: Record<string, Array<{
    name: string;
    image: string;
    price: number;
    category: string;
  }>>;
};
```

O loader rejeita `catalogKey` que não comece com `clients/natalsmartphones/releases/`, evitando seguir ponteiros fora do tenant configurado.

## Fluxo de dados

1. A página carrega com cabeçalho, hero e estrutura principal visíveis.
2. O hook solicita `clients/natalsmartphones/current.json` com cache do navegador desabilitado; o CDN continua controlando sua janela pública de 60 segundos.
3. O loader valida o ponteiro e busca o `catalog.json` imutável indicado.
4. O catálogo é validado e normalizado em produtos com IDs estáveis formados por `releaseId`, categoria e índice.
5. A página substitui a coleção exibida sem recarregar o documento.
6. Uma nova consulta ocorre a cada 60 segundos enquanto a aba está ativa e imediatamente quando a aba volta a ficar visível.
7. Se uma atualização falhar depois de já haver produtos carregados, a vitrine mantém os últimos produtos e mostra um aviso discreto com opção de tentar novamente.
8. Se a primeira consulta falhar, a estrutura da página permanece visível e a seção de catálogo mostra erro e botão de nova tentativa.

## Imagens e preços

- URL absoluta é usada sem transformação.
- Imagem relativa `natalsmartphones/arquivo.webp` torna-se `https://cdn.marvora.com.br/products/natalsmartphones/arquivo.webp`.
- Caminhos vazios não geram uma requisição de imagem inválida; o card exibe uma área visual neutra.
- O preço inteiro em centavos é formatado com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` após divisão por 100.
- O preço aparece no card e continua acompanhado do CTA de consulta pelo WhatsApp.

## Componentes

### `src/lib/catalog.ts`

Responsável por tipos, validação do ponteiro e catálogo, normalização, resolução de imagens e carregamento das duas etapas. Não depende de React.

### `src/hooks/usePublishedCatalog.ts`

Responsável pelo ciclo de vida no navegador: carregamento inicial, retry, atualização a cada 60 segundos, atualização ao retornar à aba, preservação do último catálogo e cancelamento ao desmontar.

### `src/app/page.tsx`

Responsável por compor a página e passar `products`, `loading`, `error` e `retry` para a seção da vitrine. Busca e modal continuam usando o último catálogo carregado.

### `CategoriesSection` e `Product`

`CategoriesSection` renderiza carregamento, erro inicial, aviso de atualização e catálogo vazio sem desmontar o restante da página. `Product` usa a URL de imagem já normalizada e exibe o preço formatado.

## Falhas e estados vazios

- Configuração ausente: “Catálogo indisponível no momento.”
- `current.json` ausente ou inválido: “Não foi possível localizar o catálogo publicado.”
- `catalog.json` ausente ou inválido: “Não foi possível carregar os produtos.”
- Catálogo válido sem produtos: “Novos produtos serão publicados em breve.”
- Retry não apaga produtos já exibidos.
- Requisições canceladas por desmontagem não alteram estado nem exibem erro.

## Verificação

Nenhum teste automatizado novo será criado. A implementação será verificada por:

- `npm run lint` sem erros;
- `npm run build` gerando a exportação estática;
- consulta real a `current.json` e ao release apontado;
- inspeção do build para confirmar origem e tenant corretos;
- carregamento da vitrine publicada e confirmação visual de nome, imagem, preço, categoria, busca e CTA.

## Critérios de aceite

- O produto publicado no catálogo aparece na vitrine com imagem do CDN e preço `R$ 9.000,00`.
- Uma nova publicação passa a aparecer em até aproximadamente 60 segundos, sem rebuild.
- Busca e agrupamento usam o catálogo publicado.
- Erro de rede não desmonta cabeçalho, hero, contato ou rodapé.
- O botão de nova tentativa recupera a seção após uma falha transitória.
- Nenhum produto mockado reaparece.
- As alterações não commitadas anteriores permanecem preservadas.
