# Eficiência e resiliência da vitrine Natal Smartphones

**Data:** 2026-08-16  
**Status:** aprovado para planejamento

## Contexto

A vitrine em `natalsmartphones.com` é um export estático do Next.js. O navegador carrega o catálogo público em duas etapas no domínio `cdn.marvora.com.br`: primeiro consulta `clients/natalsmartphones/current.json` e depois busca o `catalog.json` imutável do release ativo. Imagens também são servidas pelo mesmo bucket Cloudflare R2.

O painel `admin.marvora.com.br` publica alterações por seis AWS Lambda Function URLs. As Lambdas persistem o catálogo administrativo no DynamoDB, geram URLs assinadas de upload e gravam releases públicos no R2.

A arquitetura separa corretamente o tráfego público do backend administrativo e deve ser preservada. As melhorias concentram-se em reduzir leituras repetidas, tornar os objetos efetivamente cacheáveis, diminuir o JavaScript e o trabalho do navegador, fortalecer o build do painel e limitar crescimento operacional não intencional.

## Objetivos

- Preservar `output: 'export'` na vitrine e no painel, com artefatos publicáveis em `out/`, além do contrato público atual do catálogo.
- Reduzir atualizações de catálogo que não trazem benefício perceptível ao visitante.
- Atualizar o catálogo imediatamente quando uma aba antiga voltar a ficar visível.
- Garantir cache imutável para imagens cujas chaves contêm UUID.
- Evitar carregamento antecipado de todas as imagens de produtos.
- Manter conteúdo institucional fora da fronteira cliente sempre que isso reduzir o bundle sem duplicar estado.
- Impedir que o build do painel ignore erros TypeScript.
- Definir retenção finita para logs das Lambdas.
- Documentar as regras externas de cache e publicação sem modificá-las automaticamente.
- Adicionar cobertura automatizada para os comportamentos alterados.

## Fora de escopo

- Alterar DNS, criar projeto Cloudflare Pages ou aplicar Cache Rules na conta Cloudflare.
- Migrar a vitrine para SSR, ISR, Pages Functions ou Cloudflare Workers.
- Alterar autenticação, autorização, tabela DynamoDB ou contrato do catálogo público.
- Alterar visual, textos, preços, agrupamento de categorias ou fluxo de WhatsApp.
- Implementar limpeza automática de releases e imagens antigas.
- Remover stacks AWS antigas sem uma auditoria separada de consumidores.

## Abordagem escolhida

Será feita uma otimização incremental, sem trocar de plataforma. Essa abordagem mantém o custo fixo praticamente nulo, reduz risco de regressão visual e permite aplicar as Cache Rules externas depois, de forma independente.

Uma migração para renderização dinâmica poderia melhorar indexação dos produtos, mas adicionaria uma camada de execução pública e não é necessária para o objetivo atual. Uma correção mínima apenas no polling deixaria pendentes cache de imagens, qualidade do build e retenção de logs.

## Arquitetura da vitrine

### Conteúdo estático e fronteira cliente

`src/app/page.tsx` volta a ser um componente de servidor responsável por compor cabeçalho, hero, diferenciais, contato e rodapé. Um novo componente cliente concentra apenas as responsabilidades que exigem estado no navegador:

- carregamento e atualização do catálogo;
- busca de produtos;
- abertura e fechamento do modal;
- apresentação dos estados de carregamento, erro e atualização.

O `ModalProvider` permanece no layout porque coordena o botão de busca do cabeçalho com o modal renderizado pelo novo componente cliente. Isso não transforma os filhos recebidos pelo provider em módulos cliente: `page.tsx`, hero, diferenciais, contato e rodapé continuam componentes de servidor. `Header` e o novo componente de catálogo são as fronteiras cliente explícitas.

A interface entre a página e o componente cliente não transporta o catálogo. Origem e tenant continuam vindo das variáveis públicas já usadas no build.

### Política de atualização

O catálogo é carregado ao montar o componente. O hook registra o instante da última tentativa concluída com sucesso.

- Intervalo automático: cinco minutos enquanto a aba estiver visível.
- Retorno à aba: atualização imediata somente se o último sucesso tiver ocorrido há cinco minutos ou mais.
- Retry manual: sempre tenta imediatamente.
- Atualização em andamento: uma tentativa nova cancela a anterior.
- Falha após sucesso: preserva o último snapshot válido.
- Falha inicial: mantém o estado de erro e a ação de tentar novamente.

O `current.json` deixa de usar `cache: 'no-store'`. A requisição usa o comportamento padrão do navegador e o cabeçalho público de 60 segundos já emitido pelo R2. O catálogo versionado continua imutável e pode permanecer no cache do navegador por um ano.

Essa política não promete atualização em até 60 segundos para uma aba continuamente aberta. Uma nova navegação continua observando o ponteiro público após a janela de cache, e uma aba longa atualiza em até aproximadamente cinco minutos.

### Imagens de produtos

Cada card de produto mantém o `alt` atual e adiciona:

- `loading="lazy"`;
- `decoding="async"`;
- dimensões intrínsecas coerentes com a área visual do card, preservadas por CSS responsivo.

O upload assinado passa a incluir `CacheControl: public, max-age=31536000, immutable`. O cliente administrativo envia o mesmo cabeçalho no `PUT`, pois ele participa da assinatura. As chaves UUID garantem que uma imagem alterada receba outra URL e não dependa de invalidação.

## Backend e operação

### Lambda e R2

O contrato do endpoint de URL assinada permanece `{ clientId, url, key }`. Apenas os parâmetros assinados do `PutObject` e os headers do upload mudam.

As seis funções recebem retenção de logs de 30 dias por configuração do Serverless Framework. Nenhuma função, memória, timeout, permissão ou URL é alterada.

### Regras Cloudflare documentadas

O repositório documentará as seguintes configurações, mas não as aplicará:

- `cdn.marvora.com.br/products/*`: cache elegível, Edge TTL de um ano;
- `cdn.marvora.com.br/clients/*/releases/*`: Cache Everything, Edge TTL de um ano;
- `cdn.marvora.com.br/clients/*/current.json`: Cache Everything, Edge TTL de 60 segundos;
- Smart Tiered Cache habilitado para o domínio do bucket;
- validação após aplicar: a segunda requisição deve responder `CF-Cache-Status: HIT` para objetos imutáveis.

## Painel administrativo

O painel permanece integralmente compatível com `output: 'export'`: não serão introduzidos SSR, ISR, API Routes, Server Actions nem outra dependência de servidor Next em produção. `typescript.ignoreBuildErrors` será removido de `next.config.ts`. O build passa a ser o verificador de tipos de produção. Erros revelados por essa mudança serão corrigidos somente quando estiverem em código versionado do painel e sem alterar comportamento funcional.

O upload de imagens continuará aceitando JPEG e WebP. O `PUT` assinado incluirá `Cache-Control: public, max-age=31536000, immutable` além do `Content-Type` existente.

## Tratamento de falhas

- Uma falha de atualização não remove produtos já exibidos.
- O temporizador não executa consultas quando `document.visibilityState` não é `visible`.
- Eventos repetidos de visibilidade dentro da janela de cinco minutos não geram novas consultas.
- Imagem sem URL continua exibindo o placeholder atual.
- Falha no upload por incompatibilidade de headers continua produzindo erro para o produto e impede a publicação, evitando catálogo com imagem inexistente.
- Erros TypeScript do painel bloqueiam o build em vez de produzir artefato possivelmente inválido.

## Testes e verificação

### Vitrine

Será adicionada uma configuração mínima de Vitest com ambiente `jsdom` e Testing Library. Os testes cobrirão:

- carregamento inicial do catálogo;
- intervalo de cinco minutos;
- ausência de atualização em aba oculta;
- atualização ao retornar depois da janela de cinco minutos;
- ausência de atualização ao retornar antes da janela;
- atributos de carregamento da imagem do produto;
- composição da página com a fronteira cliente extraída.

### Lambda

Um teste do gerador de URLs verificará que o comando assinado inclui o `CacheControl` imutável. Quando necessário, a construção do comando será extraída para uma função pura para evitar testar a AWS SDK por mocks frágeis.

### Admin

Um teste do fluxo de upload verificará que o `PUT` envia `Content-Type` e o mesmo `Cache-Control` assinado. A lógica de upload poderá ser extraída para uma função pequena que receba `fetch` como dependência, preservando o hook existente.

### Comandos finais

- Vitrine: `npm run test`, `npm run lint`, `npm run build`.
- Lambda: `npm test` e `npx tsc --noEmit`.
- Admin: testes adicionados, `npm run lint` e `npm run build` sem ignorar erros TypeScript.
- Inspeção do diff para confirmar que arquivos não relacionados e alterações anteriores foram preservados.

## Critérios de aceite

- A vitrine mantém o mesmo conteúdo e fluxo visual.
- A primeira abertura continua carregando o release público ativo.
- Uma aba visível consulta o ponteiro no máximo uma vez a cada cinco minutos, salvo retry manual.
- Retornar a uma aba com dados recentes não gera requisição; retornar com dados antigos gera.
- Imagens de produto são lazy-loaded e mantêm placeholder quando ausentes.
- Novos uploads recebem cache imutável tanto na assinatura quanto no `PUT`.
- Logs das seis Lambdas expiram após 30 dias em novos deploys.
- O painel compila sem `ignoreBuildErrors`.
- Os builds da vitrine e do painel preservam `output: 'export'` e geram `out/index.html`.
- As Cache Rules e o procedimento de validação estão documentados.
- Testes, lint e builds definidos nesta especificação terminam com sucesso.
