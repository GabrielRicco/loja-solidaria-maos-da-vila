export type Categoria = 'croche' | 'bordado' | 'ceramica' | 'bolsas' | 'sabonetes';

export const CATEGORIAS: { valor: Categoria; rotulo: string }[] = [
  { valor: 'croche', rotulo: 'Crochê' },
  { valor: 'bordado', rotulo: 'Bordado' },
  { valor: 'ceramica', rotulo: 'Cerâmica' },
  { valor: 'bolsas', rotulo: 'Bolsas' },
  { valor: 'sabonetes', rotulo: 'Sabonetes' },
];

export const rotuloCategoria = (categoria: Categoria): string =>
  CATEGORIAS.find((c) => c.valor === categoria)?.rotulo ?? categoria;

export type Produto = {
  id: number;
  nome: string;
  descricao: string;
  categoria: Categoria;
  artesa: string;
  preco_centavos: number;
  estoque: number;
  ativo: boolean;
  criado_em: string;
  atualizado_em: string;
};

export const STATUS_PEDIDO = ['aguardando_pagamento', 'pago', 'enviado', 'entregue', 'cancelado'] as const;
export type StatusPedido = (typeof STATUS_PEDIDO)[number];
export type StatusAdmin = 'enviado' | 'entregue' | 'cancelado';

export type ItemPedido = {
  produto_id: number;
  nome_produto: string;
  quantidade: number;
  preco_unitario_centavos: number;
};

export type PedidoPublico = {
  codigo: string;
  status: StatusPedido;
  cliente_nome: string;
  cliente_email: string;
  itens: ItemPedido[];
  subtotal_centavos: number;
  doacao_centavos: number;
  total_centavos: number;
  cobranca_id: string | null;
  pix_copia_e_cola: string | null;
  criado_em: string;
  pago_em: string | null;
  atualizado_em: string;
};

export type PedidoAdmin = {
  id: number;
  codigo: string;
  origem: 'portal' | 'parceiro';
  parceiro_id: number | null;
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string;
  endereco: string;
  status: StatusPedido;
  itens: ItemPedido[];
  subtotal_centavos: number;
  doacao_centavos: number;
  total_centavos: number;
  criado_em: string;
  pago_em: string | null;
  transicoes_permitidas?: StatusAdmin[];
};

export type Resumo = {
  mes: string;
  vendas_mes_centavos: number;
  doacoes_mes_centavos: number;
  fundo_cooperativa_centavos: number;
  pedidos_pagos_mes: number;
  pedidos_por_status: Record<StatusPedido, number>;
  estoque_baixo: { id: number; nome: string; estoque: number }[];
  ultimos_pedidos: { id: number; codigo: string; cliente_nome: string; status: StatusPedido; total_centavos: number; criado_em: string }[];
  webhooks_com_falha: number;
};

export type Parceiro = { id: number; nome: string; api_key_prefixo: string; webhook_url: string; ativo: boolean; criado_em: string };

export type ParceiroCriado = {
  id: number;
  nome: string;
  webhook_url: string;
  ativo: boolean;
  api_key: string;
  webhook_segredo: string;
  aviso: string;
};

export type WebhookSaida = {
  id: number;
  parceiro_nome: string;
  pedido_codigo: string;
  evento: string;
  status: 'pendente' | 'entregue' | 'falhou';
  tentativas: number;
  proxima_tentativa_em: string;
  ultimo_status_http: number | null;
  ultimo_erro: string | null;
  criado_em: string;
  entregue_em: string | null;
};
