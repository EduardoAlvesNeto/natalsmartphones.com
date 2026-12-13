This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Publicação estática

A vitrine usa `output: 'export'` e não exige servidor Next.js ou Node.js em produção.

Configure as variáveis públicas no ambiente de build:

```dotenv
NEXT_PUBLIC_CATALOG_ORIGIN=https://cdn.marvora.com.br
NEXT_PUBLIC_CATALOG_TENANT=natalsmartphones
```

Gere o artefato e publique todo o conteúdo de `out/` no provedor estático:

```bash
npm install
npm run build
```

## Cache do catálogo no Cloudflare

O domínio `cdn.marvora.com.br` aponta para o bucket R2. As regras abaixo devem ser configuradas externamente no painel Cloudflare; este repositório não as aplica.

| Caminho | Política | Edge TTL |
| --- | --- | --- |
| `/products/*` | conteúdo cacheável | 1 ano |
| `/clients/*/releases/*` | Cache Everything | 1 ano |
| `/clients/*/current.json` | Cache Everything | 60 segundos |

Habilite também o Smart Tiered Cache para reduzir leituras no R2. Depois de aplicar as regras, consulte duas vezes um objeto imutável:

```bash
curl -I https://cdn.marvora.com.br/products/<object-key>
curl -I https://cdn.marvora.com.br/products/<object-key>
```

A primeira resposta pode retornar `CF-Cache-Status: MISS`; a segunda deve retornar `CF-Cache-Status: HIT`.
