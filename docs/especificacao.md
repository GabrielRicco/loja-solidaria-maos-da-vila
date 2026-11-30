# Loja Solidária Mãos da Vila — Especificação (Portal + Módulo de Integração)

> Projeto de Extensão V — Plataformas Digitais e Governança de Serviços de TI para Entidades Comunitárias.
> Este documento cobre os entregáveis **1 (Plataforma/Portal de Negócios Digitais)** e **3 (Módulo de Integração — APIs/Web Services)**.
> O entregável 2 (Manual de Governança de Serviços de TI) é feito por outro integrante do grupo, a partir da mesma entidade.

## 1. Contexto

**Entidade (fictícia):** Cooperativa de Artesãs Mãos da Vila, no bairro Vila Esperança (fictício), fundada em 2018, com 22 artesãs cooperadas. Produz crochê, bordado, cerâmica, bolsas de tecido reaproveitado e sabonetes artesanais.

**Situação atual:** a cooperativa vende em feira aos sábados e por WhatsApp e Instagram. Controla pedidos e estoque em caderno ou planilha e confere cada PIX manualmente. Não tem equipe de TI.

**Dores que a solução ataca:**
- as vendas dependem da feira;
- pedidos se perdem no WhatsApp;
- não há controle de estoque;
- a conferência de PIX é manual;
- não existe canal de revenda com lojas parceiras.

**Solução:** a **Loja Solidária Mãos da Vila** tem três partes:
- uma loja online com pagamento PIX confirmado automaticamente e doação opcional no checkout;
- 10% de cada venda vão para o fundo da cooperativa;
- uma API para que lojas parceiras (lojas de produtos sustentáveis, cafés) revendam os produtos.

### Fora do escopo
- Pagamento real: o gateway PIX é simulado.
- Envio de e-mails, deploy em nuvem, upload de fotos (os produtos usam ilustrações SVG por categoria), contas de cliente (a compra é feita como visitante) e cálculo de frete (a entrega é combinada pela cooperativa).
- O Manual de Governança, que é outro entregável.

## 2. Arquitetura

O repositório usa **npm workspaces**, e todas as peças sobem juntas com `npm run dev` (via `concurrently`).

```
                         ┌───────────────────────────┐
 Cliente / Admin ──────▶ │ portal/  (React)   :5173  │  Entregável 1
                         └────────────┬──────────────┘
                                      │ REST/JSON  (/api/v1)
                         ┌────────────▼──────────────┐
 Loja parceira ────────▶ │ api/  (Express)    :3000  │  Entregável 3
 simuladores/       ◀─── │ + SQLite (node:sqlite)    │
 loja-parceira :4100     └────────────┬──────────────┘
   (webhooks)                         │ POST /cobrancas   ▲ webhook assinado
                         ┌────────────▼──────────────┐
                         │ simuladores/gateway-pix   │
                         │                    :4000  │
                         └───────────────────────────┘
```

| Pasta | Papel | Tecnologia |
|---|---|---|
| `api/` | Módulo de Integração: API REST, regras de negócio, banco e webhooks | Node ≥ 22.22, Express 5, TypeScript (executado com `tsx`), Zod, `jose` (JWT), `helmet`, `cors`, `express-rate-limit`, `swagger-ui-express`, `node:sqlite` |
| `portal/` | Plataforma de Negócios Digitais: loja e área administrativa | React 19, Vite, TypeScript, React Router, `qrcode`, `vite-plugin-pwa`, CSS próprio com variáveis |
| `simuladores/gateway-pix/` | Gateway de pagamento falso. Os dados ficam em memória | Express + TypeScript, páginas HTML simples |
| `simuladores/loja-parceira/` | Sistema de uma loja parceira falsa | Express + TypeScript, páginas HTML simples |
| `pacotes/comum/` | Código compartilhado: assinatura e verificação HMAC dos webhooks | TypeScript |

**Configuração:**
- Todas as variáveis têm valor padrão para desenvolvimento, então o projeto roda sem criar `.env`.
- O arquivo `.env.example` documenta cada variável: portas, URLs, `JWT_SEGREDO`, `GATEWAY_TOKEN`, `GATEWAY_WEBHOOK_SEGREDO`, a chave de API da loja parceira de demonstração, e o e-mail e a senha do admin de teste.

**Banco:**
- É um arquivo SQLite em `api/dados/loja.db`, ignorado pelo Git.
- Na primeira execução as tabelas são criadas e o seed roda automaticamente.
- `npm run reset` apaga o arquivo e recria os dados.
- Valores em dinheiro são inteiros em **centavos**. Datas são texto ISO 8601 (UTC).

## 3. Modelo de dados

**produtos:** `id`, `nome`, `descricao`, `categoria` (`croche` | `bordado` | `ceramica` | `bolsas` | `sabonetes`), `artesa`, `preco_centavos` (> 0), `estoque` (≥ 0), `ativo` (0/1), `criado_em`, `atualizado_em`.

**pedidos:**
- Identificação: `id`, `codigo` (público, formato `LS-XXXXX`, único), `origem` (`portal` | `parceiro`), `parceiro_id` (nulo quando a origem é o portal).
- Cliente: `cliente_nome`, `cliente_email`, `cliente_telefone`, `endereco` (texto livre).
- Situação e valores: `status`, `subtotal_centavos`, `doacao_centavos`, `total_centavos`.
- Cobrança: `cobranca_id`, `pix_copia_e_cola`.
- Idempotência: `idempotency_key`, com índice único de expressão em (`origem`, `COALESCE(parceiro_id, 0)`, `idempotency_key`). O `COALESCE` é necessário porque no SQLite valores `NULL` nunca colidem em índice único, e sem ele os pedidos do portal escapariam da regra.
- Datas: `criado_em`, `pago_em`, `atualizado_em`.

**itens_pedido:** `id`, `pedido_id`, `produto_id`, `nome_produto` (cópia do nome no momento da compra), `quantidade` (≥ 1), `preco_unitario_centavos`.

**parceiros:** `id`, `nome`, `api_key_hash` (SHA-256, único), `api_key_prefixo` (os primeiros caracteres, para exibir no admin), `webhook_url`, `webhook_segredo`, `ativo`, `criado_em`.

**admins:** `id`, `nome`, `email` (único), `senha_hash` (scrypt com salt).

**webhooks_saida** (fila de avisos para os parceiros): `id`, `parceiro_id`, `pedido_id`, `evento`, `payload` (JSON), `status` (`pendente` | `entregue` | `falhou`), `tentativas`, `proxima_tentativa_em`, `ultimo_status_http`, `ultimo_erro`, `criado_em`, `entregue_em`.

### Status do pedido

```
aguardando_pagamento ──▶ pago ──▶ enviado ──▶ entregue
        │                 │
        └──▶ cancelado ◀──┘
```

- Qualquer outra transição responde `409 TRANSICAO_INVALIDA`.
- O cancelamento devolve o estoque.
- A transição para `pago` só acontece pelo webhook do gateway, nunca pelo admin.

## 4. API — `/api/v1`

### Público (usado pelo portal)
| Método e rota | Descrição |
|---|---|
| `GET /produtos?busca=&categoria=` | Lista os produtos ativos |
| `GET /produtos/:id` | Detalhe de um produto ativo (404 se estiver inativo ou não existir) |
| `POST /pedidos` | Cria um pedido de origem `portal`. Header `Idempotency-Key` opcional. Corpo: `cliente{nome,email,telefone,endereco}`, `itens[{produto_id,quantidade}]`, `doacao_centavos` (0 a 100000) |
| `GET /pedidos/:codigo` | Acompanhamento: status, itens, totais, `cobranca_id` e PIX copia-e-cola (estes dois enquanto aguarda pagamento) e datas. O e-mail aparece mascarado (`ma***@x.com`) e o endereço não é exposto |

### Admin (header `Authorization: Bearer <JWT>`, validade de 8 h)
| Método e rota | Descrição |
|---|---|
| `POST /auth/login` | `{email, senha}` → `{token, admin{nome,email}}`. Limite de 5 tentativas por minuto por IP |
| `GET /admin/produtos` | Lista todos os produtos, incluindo os inativos |
| `POST /admin/produtos`, `PUT /admin/produtos/:id` | Cria ou edita (inclui `ativo`) |
| `DELETE /admin/produtos/:id` | Desativa o produto (exclusão lógica) |
| `GET /admin/pedidos?status=` | Lista os pedidos, do mais novo para o mais antigo |
| `GET /admin/pedidos/:id` | Detalhe completo |
| `PATCH /admin/pedidos/:id/status` | `{status: enviado | entregue | cancelado}` |
| `GET /admin/parceiros` | Lista os parceiros (só o prefixo da chave) |
| `POST /admin/parceiros` | `{nome, webhook_url}` → devolve a `api_key` e o `webhook_segredo` **uma única vez** |
| `DELETE /admin/parceiros/:id` | Desativa o parceiro (a chave deixa de funcionar) |
| `GET /admin/webhooks?status=` | Log da fila de webhooks enviados |
| `POST /admin/webhooks/:id/reenviar` | Volta um webhook `falhou` para `pendente`, com as tentativas zeradas |
| `GET /admin/resumo` | Vendas do mês, doações do mês, fundo da cooperativa (10% das vendas do mês), pedidos por status, produtos com estoque ≤ 3, os 5 últimos pedidos e a quantidade de webhooks com falha |

"Vendas do mês" soma o `subtotal_centavos` dos pedidos com status `pago`, `enviado` ou `entregue` cuja data `pago_em` cai no mês corrente. A doação entra separada, em "doações do mês".

### Parceiros (header `X-API-Key`; limite de 60 requisições por minuto por chave)
| Método e rota | Descrição |
|---|---|
| `GET /parceiros/catalogo` | Produtos ativos com estoque > 0 |
| `POST /parceiros/pedidos` | Cria um pedido de origem `parceiro`. **`Idempotency-Key` obrigatório.** Mesmo corpo do portal, mas sem doação |
| `GET /parceiros/pedidos/:codigo` | Consulta, restrita aos pedidos do próprio parceiro (404 para os pedidos dos outros) |

### Webhook recebido
| Método e rota | Descrição |
|---|---|
| `POST /webhooks/pagamentos` | Recebe o aviso de pagamento do gateway. Exige `X-Assinatura` válida |

### Infra
- `GET /health` (fora de `/api/v1`) → `{status:"ok", banco:"ok", versao}`.
- `GET /docs` mostra a interface Swagger, gerada a partir de `api/openapi.yaml`, escrito à mão.

### Criação de pedido (portal e parceiro)
1. Valida o corpo com Zod. Os produtos precisam existir e estar ativos, as quantidades vão de 1 a 20, e não pode haver produto repetido.
2. Se a mesma `Idempotency-Key` já foi usada nesse escopo, devolve o pedido original (`200` e header `Idempotent-Replayed: true`), sem criar outro.
3. **Calcula os preços no servidor**, ignorando qualquer preço enviado pelo cliente.
4. Chama o gateway com `POST /cobrancas`, com timeout de 5 s. Se der erro ou estourar o tempo, responde `503 GATEWAY_INDISPONIVEL` e nada é gravado.
5. Em uma única transação, confere e reserva o estoque e grava o pedido como `aguardando_pagamento`, junto com `cobranca_id` e `pix_copia_e_cola`. Se faltar estoque, responde `409 ESTOQUE_INSUFICIENTE` (com os itens em `detalhes`) e a cobrança criada fica órfã no simulador, o que é aceitável. Se a gravação violar o índice de idempotência (duas requisições simultâneas com a mesma chave), a transação é desfeita e a API devolve o pedido que já foi gravado, como no passo 2.
6. Responde `201` com o pedido.

### Pagamento confirmado
1. O gateway chama `POST /webhooks/pagamentos` com a assinatura.
2. A API verifica a assinatura e o timestamp. Se falhar, responde `401`.
3. A API localiza o pedido pelo `cobranca_id`. Se não encontrar, responde `404`.
4. Se o pedido já estiver `pago` ou depois disso, responde `200` sem fazer nada. Isso torna o webhook idempotente.
5. Se o pedido estiver `cancelado`, responde `200` e registra um aviso no log.
6. Nos outros casos, marca o pedido como `pago`, grava `pago_em` e, se a origem for `parceiro`, coloca o evento `pedido.pago` na fila `webhooks_saida`.

As mudanças de status feitas pelo admin (`enviado`, `entregue`, `cancelado`) também colocam um evento na fila quando o pedido veio de um parceiro.

## 5. Integrações (contratos)

### Assinatura HMAC (`pacotes/comum`)
- Header: `X-Assinatura: t=<unix_segundos>,v1=<hex>`.
- O valor `v1` é `HMAC-SHA256(segredo, "<t>.<corpo_bruto>")`.
- A verificação usa `timingSafeEqual` e rejeita `|agora − t| > 300 s`.
- O mesmo esquema serve para os dois sentidos: gateway → API, com `GATEWAY_WEBHOOK_SEGREDO`, e API → parceiro, com o `webhook_segredo` do parceiro.

### Gateway PIX simulado (`:4000`, dados em memória)
- `POST /cobrancas` (header `X-Gateway-Token`):
  - corpo: `{valor_centavos, referencia, webhook_url}`;
  - resposta: `201 {id, status:"pendente", pix_copia_e_cola, criado_em}`.
  - O `pix_copia_e_cola` é uma string fictícia no formato do PIX "copia e cola", que o portal transforma em QR Code.
- `GET /cobrancas/:id` → estado da cobrança.
- `GET /` é uma página que lista as cobranças (pendentes e pagas), cada pendente com um botão **Pagar**.
- `GET /pagar/:id` é uma página de uma única cobrança, com o botão **Pagar**. É para ela que o portal aponta.
- `POST /cobrancas/:id/pagar`:
  - marca a cobrança como paga e envia o webhook `{id_evento, evento:"cobranca.paga", cobranca_id, referencia, valor_centavos, pago_em}` para a `webhook_url`;
  - a página mostra o status HTTP da resposta da API;
  - se a API não responder, a cobrança continua `paga` no gateway, e o botão **Reenviar webhook** aparece ao lado dela.

### Webhooks para parceiros
- **Eventos:** `pedido.pago`, `pedido.enviado`, `pedido.entregue`, `pedido.cancelado`.
- **Payload:** `{id_evento, evento, criado_em, dados:{codigo, status, total_centavos, itens[{produto_id,nome_produto,quantidade,preco_unitario_centavos}]}}`.
- **Envio:** um worker da API roda a cada 2 s e pega os itens `pendente` cuja `proxima_tentativa_em` já passou. Cada envio tem timeout de 5 s, e só conta como sucesso uma resposta 2xx.
- **Tentativas:** no máximo 5. Os intervalos depois de cada falha são 5 s, 15 s, 45 s e 2 min. Na 5ª falha o item vira `falhou`.
- **Ordem:** os eventos não têm garantia de ordem. O parceiro deve usar `status` e `criado_em` para decidir o estado final.

### Loja parceira simulada (`:4100`, "Café Raízes")
- **Configuração:** usa a chave de API e o segredo do parceiro de demonstração criados pelo seed, com os mesmos valores padrão do `.env.example`.
- **`GET /`:** a página mostra:
  - o catálogo obtido em `GET /parceiros/catalogo`;
  - o botão **Criar pedido de teste**, que escolhe um produto com estoque e gera um `Idempotency-Key` UUID;
  - os pedidos criados;
  - o log dos webhooks recebidos, indicando se a assinatura é válida ou inválida;
  - o botão **Simular fora do ar**.
- **`POST /webhooks`:** recebe os eventos e verifica a assinatura. Quando "fora do ar" está ligado, responde `503`, o que permite demonstrar os reenvios.

## 6. Portal (`:5173`)

O layout é mobile-first e responsivo, e o portal é um PWA instalável (manifest e service worker com `vite-plugin-pwa`). Cores: terracota, creme e verde-oliva. Os produtos aparecem com ilustrações SVG por categoria. A URL da API vem de `VITE_API_URL`, com padrão `http://localhost:3000/api/v1`.

### Rotas públicas
| Rota | Tela |
|---|---|
| `/` | Início: apresentação da cooperativa (história, 22 artesãs, 10% para o fundo), produtos em destaque e chamada para a loja |
| `/loja` | Grade de produtos com busca e filtro por categoria |
| `/produto/:id` | Detalhe com a artesã, o preço, o estoque, o seletor de quantidade e o botão "adicionar ao carrinho" |
| `/carrinho` | Itens, quantidades, remoção e subtotal. O carrinho fica no `localStorage`, com leitura e escrita protegidas por try/catch |
| `/checkout` | Nome, e-mail, telefone e endereço, mais a doação opcional (R$ 5, 10, 20 ou outro valor). O `Idempotency-Key` é gerado ao abrir a tela e reaproveitado se o envio for repetido (clique duplo, nova tentativa depois de erro). Quando o pedido é criado, limpa o carrinho e vai para a tela de pagamento |
| `/pedido/:codigo/pagamento` | QR Code e copia-e-cola do PIX, mais o link "Abrir simulador de pagamento" (`:4000/pagar/:cobranca_id`). Consulta `GET /pedidos/:codigo` a cada 3 s e mostra "Pagamento confirmado!" quando o status muda |
| `/acompanhar` e `/acompanhar/:codigo` | Busca por código e linha do tempo do status |

### Rotas de admin (o JWT fica no `localStorage`; um 401 leva de volta ao login)
| Rota | Tela |
|---|---|
| `/admin/login` | Login |
| `/admin` | Painel com os dados de `GET /admin/resumo` |
| `/admin/produtos` | Tabela, formulário de criação e edição, ativar e desativar |
| `/admin/pedidos` | Lista com filtro por status, detalhe e botões de transição (só os válidos para o status atual) |
| `/admin/parceiros` | Lista e cadastro. A chave e o segredo aparecem uma vez, com botão de copiar. Há a opção de desativar e o histórico de webhooks, com o botão "reenviar" nos que falharam |

Os erros da API aparecem como mensagens amigáveis, usando o campo `mensagem`.

## 7. Segurança e erros

- **Formato único de erro:** `{"erro":{"codigo","mensagem","detalhes"?}}`. Os códigos possíveis:

  | Código | Status HTTP |
  |---|---|
  | `VALIDACAO` | 400 |
  | `NAO_AUTENTICADO` | 401 |
  | `ASSINATURA_INVALIDA` | 401 |
  | `PROIBIDO` | 403 |
  | `NAO_ENCONTRADO` | 404 |
  | `ESTOQUE_INSUFICIENTE` | 409 |
  | `TRANSICAO_INVALIDA` | 409 |
  | `MUITAS_REQUISICOES` | 429 |
  | `GATEWAY_INDISPONIVEL` | 503 |
  | `ERRO_INTERNO` | 500 |

  Erros 500 não expõem o stack trace.
- **Credenciais:**
  - Senhas: `scrypt` com salt aleatório.
  - Chaves de API: 32 bytes aleatórios com o prefixo `ls_`, guardadas como SHA-256.
  - JWT: HS256 com `JWT_SEGREDO`.
- **Proteções da API:** `helmet`, CORS liberado só para a origem do portal (as rotas de parceiros e de webhook não dependem de CORS, porque são chamadas servidor a servidor) e limite de 100 kB no corpo das requisições.
- **Rastreio:** o middleware `X-Request-Id` aceita o id recebido ou gera um UUID, devolve-o na resposta, repassa-o nas chamadas ao gateway, e registra uma linha de log por requisição (método, rota, status, duração, id).

## 8. Seed (dados iniciais)

- **Produtos:** 15 produtos, 3 por categoria, com artesãs fictícias, preços de R$ 15 a R$ 180 e estoques variados (alguns ≤ 3, para aparecerem como estoque baixo).
- **Admin:** "Coordenação Mãos da Vila", com o e-mail `admin@maosdavila.test` e a senha de teste definida em `.env.example` (valor padrão no código e citado no README).
- **Parceiro:** "Café Raízes", com `webhook_url` `http://localhost:4100/webhooks` e a chave e o segredo de demonstração fixos (iguais ao padrão do simulador).

## 9. Testes (`npm test`, com Vitest + Supertest)

A API é exportada como `criarApp(config)` e o banco fica em memória (`:memory:`). Nos testes de unidade o gateway é um objeto falso injetado na API; o teste de ponta a ponta usa o simulador real por HTTP.

- **Catálogo:** lista só os produtos ativos; a busca e o filtro funcionam.
- **Pedido:**
  - calcula o total no servidor;
  - recusa um item inexistente ou inativo (400);
  - recusa estoque insuficiente (409);
  - quando o gateway cai, responde 503 e não grava nada;
  - reserva o estoque;
  - com a mesma `Idempotency-Key`, devolve o mesmo pedido.
- **Webhook de pagamento:** com assinatura válida, o pedido vira `pago`; com assinatura inválida ou expirada, responde 401; repetido, responde 200 sem efeito.
- **Status:** as transições válidas e inválidas; o cancelamento devolve o estoque.
- **Admin:** responde 401 sem token; login certo e login errado.
- **Parceiros:** chave inválida ou inativa dá 401; um parceiro não enxerga o pedido de outro; o `Idempotency-Key` é obrigatório.
- **Fila de webhooks:** envia com assinatura; em caso de falha, reagenda com os intervalos crescentes; depois de 5 falhas, marca `falhou`; o botão reenviar funciona.
- **HMAC (`pacotes/comum`):** assinar e verificar; corpo adulterado; timestamp vencido.
- **Ponta a ponta:** sobe a API, o gateway e a loja parceira em portas aleatórias e percorre o fluxo: parceiro cria pedido → gateway paga → API marca `pago` → parceiro recebe `pedido.pago` com assinatura válida.

## 10. README (para quem vai corrigir)

O README é escrito em português e traz:
1. O que é o projeto e a entidade.
2. O diagrama da arquitetura, em Mermaid.
3. Os requisitos (Node ≥ 22.22).
4. Como rodar: `npm install` e depois `npm run dev`.
5. A tabela de URLs: portal, API, Swagger, gateway e loja parceira.
6. O login de teste.
7. O **roteiro de teste passo a passo**: comprar, pagar no simulador, ver o pedido confirmado, entrar no admin e marcar como enviado, ver o webhook chegar na loja parceira, ligar "fora do ar" e ver os reenvios.
8. Os scripts `test` e `reset`.
9. A estrutura de pastas.
10. Uma **tabela que liga cada disciplina do PDF ao que foi implementado**:
    - Negócios Digitais → loja, doação e fundo;
    - Sistemas Distribuídos → API, webhooks, idempotência e reenvios;
    - Gestão de Serviços de TI → health check, log de webhooks e reenvio manual;
    - Tópicos Avançados → TypeScript, React, testes e validação.
