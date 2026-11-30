export const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';
export const GATEWAY_URL: string = import.meta.env.VITE_GATEWAY_URL ?? 'http://localhost:4000';
export const URL_DOCS = `${API_URL.replace(/\/api\/v1\/?$/, '')}/docs`;

export class ErroDaApi extends Error {
  status: number;
  codigo: string;
  detalhes?: unknown;

  constructor(status: number, codigo: string, mensagem: string, detalhes?: unknown) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export type OpcoesChamada = {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  token?: string | null;
  headers?: Record<string, string>;
};

export async function chamarApi<T>(caminho: string, opcoes: OpcoesChamada = {}): Promise<T> {
  const headers: Record<string, string> = { ...opcoes.headers };
  if (opcoes.corpo !== undefined) headers['Content-Type'] = 'application/json';
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`;

  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}${caminho}`, {
      method: opcoes.metodo ?? 'GET',
      headers,
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
    });
  } catch {
    throw new ErroDaApi(0, 'SEM_CONEXAO', 'Não foi possível falar com o servidor da loja. Confira se a API está rodando (npm run dev).');
  }

  if (resposta.status === 204) return undefined as T;
  const dados = await resposta.json().catch(() => null);
  if (!resposta.ok) {
    const erro = dados?.erro;
    throw new ErroDaApi(resposta.status, erro?.codigo ?? 'ERRO', erro?.mensagem ?? `Erro inesperado (HTTP ${resposta.status}).`, erro?.detalhes);
  }
  return dados as T;
}

export type ErroDescrito = { mensagem: string; detalhes: string[] };

const NOMES_CAMPOS: Record<string, string> = {
  'cliente.nome': 'Nome',
  'cliente.email': 'E-mail',
  'cliente.telefone': 'Telefone',
  'cliente.endereco': 'Endereço',
  doacao_centavos: 'Doação',
  itens: 'Itens',
  nome: 'Nome',
  descricao: 'Descrição',
  categoria: 'Categoria',
  artesa: 'Artesã',
  preco_centavos: 'Preço',
  estoque: 'Estoque',
  webhook_url: 'URL do webhook',
};

/** Transforma o erro da API em textos para mostrar na tela. */
export function descreverErro(e: unknown): ErroDescrito {
  if (!(e instanceof ErroDaApi)) return { mensagem: 'Algo deu errado. Tente novamente.', detalhes: [] };
  const lista: unknown[] = Array.isArray(e.detalhes) ? e.detalhes : [];
  const detalhes = lista
    .map((d) => {
      const item = d as { campo?: string; mensagem?: string; nome?: string; disponivel?: number; solicitado?: number };
      if (e.codigo === 'ESTOQUE_INSUFICIENTE') return `${item.nome}: só há ${item.disponivel} disponível(is) e você pediu ${item.solicitado}.`;
      if (item.campo && item.mensagem) return `${NOMES_CAMPOS[item.campo] ?? item.campo}: ${item.mensagem}`;
      return null;
    })
    .filter((texto): texto is string => texto !== null);
  return { mensagem: e.message, detalhes };
}
