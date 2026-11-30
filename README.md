# Loja Solidária Mãos da Vila

**Projeto de Extensão V:** Plataformas Digitais e Governança de Serviços de TI para Entidades Comunitárias.

Este repositório contém dois entregáveis do grupo:

| Entregável | Pasta |
|---|---|
| **1. Plataforma/Portal de Negócios Digitais** (aplicação web e móvel) | [`portal/`](portal) |
| **3. Módulo de Integração** (APIs e Web Services) | [`api/`](api), com os sistemas externos simulados em [`simuladores/`](simuladores) |

> A entidade é **fictícia** e os pagamentos são **simulados**. Nenhum dinheiro de verdade é movimentado.

## A entidade

A **Cooperativa de Artesãs Mãos da Vila** (bairro Vila Esperança, desde 2018) reúne 22 artesãs que produzem crochê, bordado, cerâmica, bolsas de tecido reaproveitado e sabonetes artesanais.

Antes, a cooperativa vendia só na feira de sábado e pelo WhatsApp, controlava pedidos e estoque num caderno e conferia cada PIX na mão. A **Loja Solidária** leva a cooperativa para a internet:

- uma loja online com pagamento por PIX, confirmado automaticamente;
- doação opcional no checkout, e 10% de cada venda vão para o fundo da cooperativa;
- uma API para que lojas parceiras (por exemplo, o *Café Raízes*) revendam os produtos.

## Arquitetura

```mermaid
flowchart LR
  C["Cliente e coordenação<br/>(navegador ou celular)"] -->|HTTP| P["Portal React<br/>:5173"]
  P -->|"REST /api/v1"| A["API Node.js + Express<br/>:3000 · SQLite"]
  A -->|"POST /cobrancas"| G["Gateway PIX simulado<br/>:4000"]
  G -->|"webhook assinado (HMAC)"| A
  L["Loja parceira simulada<br/>Café Raízes · :4100"] -->|"X-API-Key"| A
  A -->|"webhooks assinados + reenvio"| L
```

| Serviço | Pasta | Papel |
|---|---|---|
| Portal | `portal/` | Loja (vitrine, carrinho, checkout, PIX, acompanhamento) e área da coordenação. React + Vite, instalável como aplicativo (PWA). |
| API | `api/` | Regras de negócio, banco SQLite, autenticação, integração com o gateway e com os parceiros. Documentação Swagger em `/docs`. |
| Gateway PIX | `simuladores/gateway-pix/` | Banco falso: cria cobranças, tem um botão "Pagar" e avisa a API por webhook assinado. |
| Loja parceira | `simuladores/loja-parceira/` | Sistema falso de uma loja parceira: consulta o catálogo, cria pedidos e recebe avisos. |
| Código comum | `pacotes/comum/` | Assinatura HMAC dos webhooks e utilitários usados por todos. |

## Como rodar

**Requisito:** [Node.js](https://nodejs.org) **22.22 ou mais novo** (recomendado: 24 LTS). Não é preciso instalar banco de dados nem mais nada: o SQLite já vem dentro do Node.

```bash
npm install
npm run dev
```

O `npm run dev` sobe os quatro serviços de uma vez:

| O quê | Endereço |
|---|---|
| **Loja (portal)** | http://localhost:5173 |
| **Área da coordenação** | http://localhost:5173/admin |
| **API: documentação Swagger** | http://localhost:3000/docs |
| Gateway PIX simulado | http://localhost:4000 |
| Loja parceira simulada | http://localhost:4100 |

**Login de teste da coordenação:** `admin@maosdavila.test` / `artesanato123`

Na primeira execução, a API cria o banco (`api/dados/loja.db`) com 15 produtos, o login da coordenação e a loja parceira de demonstração.

## Roteiro de teste (cerca de 10 minutos)

1. **Comprar:** abra http://localhost:5173, escolha produtos, vá ao carrinho e finalize a compra preenchendo seus dados. Se quiser, escolha uma doação.
2. **Pagar:** a tela mostra o QR Code e o "PIX copia e cola". Clique em **Abrir simulador de pagamento** e, no simulador, em **Pagar**.
3. **Ver a confirmação automática:** volte para a loja. Em até 3 segundos, a tela muda para **Pagamento confirmado**. Isso acontece porque o gateway avisou a API por webhook, sem ninguém conferir comprovante.
4. **Acompanhar:** em *Meu pedido*, digite o código (ex.: `LS-7F3K2`) e veja a linha do tempo.
5. **Coordenação:** entre em http://localhost:5173/admin. Veja o painel (vendas, doações, fundo de 10% e estoque baixo) e, em *Pedidos*, marque o pedido como enviado e depois como entregue.
6. **Integração com parceiro:** abra a loja parceira (http://localhost:4100) e clique em **Criar pedido de teste**. Pague esse pedido no gateway (http://localhost:4000). Em alguns segundos (a página da loja parceira se atualiza sozinha a cada 5 s), ela mostra o webhook `pedido.pago` com assinatura **válida**.
7. **Resiliência:** na loja parceira, clique em **Simular fora do ar**. No admin, marque o pedido dela como enviado. Em *Admin › Parceiros › Webhooks enviados* (clique em **Atualizar**), o aviso aparece com tentativas falhando com HTTP 503; a API tenta de novo depois de 5 s, 15 s, 45 s e 2 min. Clique em **Voltar ao ar** na loja parceira: na próxima tentativa o aviso fica **Entregue**. (Se a loja ficar fora do ar por mais de ~3 minutos, as 5 tentativas se esgotam, o aviso fica **Falhou** e aparece o botão **Reenviar**.)
8. **API direto:** em http://localhost:3000/docs dá para testar todas as rotas pelo navegador (botão *Authorize* para o token JWT ou para a chave de API).

Para voltar os dados ao estado inicial, pare o `npm run dev` e rode `npm run reset`.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe portal, API, gateway e loja parceira |
| `npm test` | Roda todos os testes automatizados (API, gateway, assinatura, portal) |
| `npm run typecheck` | Confere os tipos TypeScript de todos os pacotes |
| `npm run build` | Gera a versão de produção do portal (`portal/dist`), com PWA |
| `npm run reset` | Apaga o banco; ele é recriado com os dados de exemplo no próximo `dev` |

Para instalar o portal como aplicativo no computador: `npm run build`, depois `npm run preview -w @loja/portal` (com a API rodando) e use **Instalar app** no navegador. (No celular, seria preciso publicar o portal com HTTPS.)

## Módulo de Integração (API)

A API é REST/JSON, versionada em `/api/v1`, e está documentada no Swagger (`/docs`). Ela tem três tipos de cliente:

| Cliente | Autenticação | Exemplos de rota |
|---|---|---|
| Portal (público) | nenhuma | `GET /produtos`, `POST /pedidos`, `GET /pedidos/{codigo}` |
| Coordenação | JWT (`POST /auth/login`) | `/admin/produtos`, `/admin/pedidos/{id}/status`, `/admin/resumo`, `/admin/parceiros`, `/admin/webhooks` |
| Lojas parceiras | header `X-API-Key` | `GET /parceiros/catalogo`, `POST /parceiros/pedidos`, `GET /parceiros/pedidos/{codigo}` |

**Como a troca de dados distribuída fica segura e confiável:**

- **Webhooks assinados (HMAC-SHA256)** nos dois sentidos (gateway → API e API → parceiro), no header `X-Assinatura: t=<timestamp>,v1=<assinatura>`. Mensagens adulteradas ou com mais de 5 minutos são recusadas.
- **Idempotência:** com o header `Idempotency-Key`, repetir o mesmo pedido (clique duplo, rede instável) devolve o pedido original em vez de criar outro. Para parceiros, o header é obrigatório.
- **Fila de saída (outbox) com reenvio:** os avisos aos parceiros são gravados numa tabela e enviados por um worker. Se o parceiro falhar, o worker tenta de novo depois de 5 s, 15 s, 45 s e 2 min. Depois disso, o aviso fica como "falhou" e pode ser reenviado pelo admin.
- **Timeouts** de 5 s nas chamadas externas. Se o gateway cair, o pedido não é criado e o estoque não fica preso.
- **Rastreio:** toda resposta traz um `X-Request-Id`, repassado ao gateway e registrado nos logs.
- **Chaves de API** guardadas só como hash. **Senhas** com `scrypt`. **Limite de requisições** no login (5/min) e para parceiros (60/min).
- **Preços calculados no servidor:** alterar o preço no navegador não muda o valor cobrado.

Exemplo de pedido feito por um parceiro (terminal Git Bash, Linux ou macOS; no Windows também dá para testar pelo Swagger em http://localhost:3000/docs):

```bash
curl -X POST http://localhost:3000/api/v1/parceiros/pedidos \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ls_demo_cafe_raizes_123456" \
  -H "Idempotency-Key: pedido-cafe-0001" \
  -d '{"cliente":{"nome":"Ana","email":"ana@exemplo.test","telefone":"11999990000","endereco":"Rua A, 10"},"itens":[{"produto_id":7,"quantidade":1}]}'
```

## Como o projeto atende cada disciplina

| Disciplina | Onde aparece no projeto |
|---|---|
| **Negócios Digitais** | Loja online (e-commerce social), PIX, doação no checkout, fundo de 10%, canal de revenda com parceiros e painel de vendas e doações |
| **Sistemas Distribuídos** | API REST versionada, integração com gateway e parceiros por HTTP, webhooks assinados, idempotência, fila com reenvio e espera crescente, timeouts e rastreio por `X-Request-Id` |
| **Gestão de Serviços de TI** | Health check (`/health`) para monitoramento, log de webhooks com reenvio manual, mensagens de erro padronizadas, `reset` para restaurar o serviço. Serve de base para o catálogo e os SLAs do Manual de Governança |
| **Tópicos Avançados em Programação** | TypeScript de ponta a ponta, React 19, Express 5, validação com Zod, testes automatizados (Vitest e Supertest, inclusive um teste de ponta a ponta com os 3 sistemas conversando por HTTP) e documentação OpenAPI |

## Estrutura de pastas

```
api/                    Módulo de Integração
  openapi.yaml          documentação da API (Swagger)
  src/rotas/            rotas públicas, admin, parceiros e webhooks
  src/pedidos/          criação, transições de status e resumo
  src/webhooks/fila.ts  fila de saída com reenvio (outbox)
  src/db/               esquema SQLite e dados de exemplo
  test/                 testes automatizados (inclui ponta a ponta)
portal/                 Plataforma de Negócios Digitais (React)
  src/paginas/          loja: início, vitrine, produto, carrinho, checkout, pagamento, acompanhar
  src/admin/            área da coordenação
simuladores/
  gateway-pix/          banco/gateway PIX falso
  loja-parceira/        sistema falso do Café Raízes
pacotes/comum/          assinatura HMAC e utilitários compartilhados
docs/especificacao.md   especificação e decisões de projeto
```

## Configuração

Funciona sem configuração nenhuma. Para mudar portas, segredos ou o login de teste, copie `.env.example` para `.env` e edite.

## Limitações conhecidas

- O pagamento é simulado. Para usar um provedor real, basta trocar a implementação da interface `Gateway` (`api/src/gateway/gateway.ts`).
- O SQLite local atende ao volume da cooperativa. Para vários servidores, seria preciso trocar por um banco como o PostgreSQL.
- Não há envio de e-mails nem cálculo de frete: a entrega é combinada pela cooperativa.
