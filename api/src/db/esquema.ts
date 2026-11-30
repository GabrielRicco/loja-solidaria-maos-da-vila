export const ESQUEMA = `
CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  categoria TEXT NOT NULL CHECK (categoria IN ('croche', 'bordado', 'ceramica', 'bolsas', 'sabonetes')),
  artesa TEXT NOT NULL,
  preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
  estoque INTEGER NOT NULL CHECK (estoque >= 0),
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL,
  atualizado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS parceiros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  api_key_hash TEXT NOT NULL UNIQUE,
  api_key_prefixo TEXT NOT NULL,
  webhook_url TEXT NOT NULL,
  webhook_segredo TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0, 1)),
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  origem TEXT NOT NULL CHECK (origem IN ('portal', 'parceiro')),
  parceiro_id INTEGER REFERENCES parceiros(id),
  cliente_nome TEXT NOT NULL,
  cliente_email TEXT NOT NULL,
  cliente_telefone TEXT NOT NULL,
  endereco TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado')),
  subtotal_centavos INTEGER NOT NULL,
  doacao_centavos INTEGER NOT NULL DEFAULT 0,
  total_centavos INTEGER NOT NULL,
  cobranca_id TEXT NOT NULL,
  pix_copia_e_cola TEXT NOT NULL,
  idempotency_key TEXT,
  criado_em TEXT NOT NULL,
  pago_em TEXT,
  atualizado_em TEXT NOT NULL
);
-- COALESCE porque no SQLite valores NULL nunca colidem em índice único.
CREATE UNIQUE INDEX IF NOT EXISTS ux_pedidos_idempotencia
  ON pedidos (origem, COALESCE(parceiro_id, 0), idempotency_key);
CREATE INDEX IF NOT EXISTS ix_pedidos_cobranca ON pedidos (cobranca_id);

CREATE TABLE IF NOT EXISTS itens_pedido (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  nome_produto TEXT NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade >= 1),
  preco_unitario_centavos INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS webhooks_saida (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  parceiro_id INTEGER NOT NULL REFERENCES parceiros(id),
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  evento TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pendente', 'entregue', 'falhou')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  proxima_tentativa_em TEXT NOT NULL,
  ultimo_status_http INTEGER,
  ultimo_erro TEXT,
  criado_em TEXT NOT NULL,
  entregue_em TEXT
);
CREATE INDEX IF NOT EXISTS ix_webhooks_pendentes ON webhooks_saida (status, proxima_tentativa_em);
`;
