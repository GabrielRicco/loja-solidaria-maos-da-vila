import type { Config } from '../config.ts';
import { criarProduto, type DadosProduto } from '../produtos/repositorio.ts';
import { hashChave } from '../seguranca/chaves.ts';
import { gerarHashSenha } from '../seguranca/senha.ts';
import { agoraIso, emTransacao, um, type Banco } from './banco.ts';

/** A ordem importa: os testes usam os ids 1, 9 e 13. */
export const PRODUTOS_INICIAIS: Omit<DadosProduto, 'ativo'>[] = [
  { nome: 'Tapete de crochê redondo', categoria: 'croche', artesa: 'Dona Lourdes', preco_centavos: 12000, estoque: 4, descricao: 'Tapete de 80 cm feito com barbante 100% algodão, em tons de terra.' },
  { nome: 'Jogo americano de crochê (4 peças)', categoria: 'croche', artesa: 'Dona Lourdes', preco_centavos: 8500, estoque: 6, descricao: 'Quatro jogos americanos ovais, laváveis à mão.' },
  { nome: 'Amigurumi gatinho', categoria: 'croche', artesa: 'Rita Moura', preco_centavos: 6000, estoque: 2, descricao: 'Bichinho de 20 cm com enchimento antialérgico.' },
  { nome: 'Pano de prato bordado à mão', categoria: 'bordado', artesa: 'Cida Ferreira', preco_centavos: 2500, estoque: 15, descricao: 'Algodão cru com barrado de flores do campo.' },
  { nome: 'Bastidor decorativo Flores do Quintal', categoria: 'bordado', artesa: 'Joana Prado', preco_centavos: 7000, estoque: 3, descricao: 'Bordado livre em bastidor de 20 cm, pronto para pendurar.' },
  { nome: 'Toalha de lavabo bordada', categoria: 'bordado', artesa: 'Cida Ferreira', preco_centavos: 4500, estoque: 8, descricao: 'Toalha felpuda com bordado em ponto cruz.' },
  { nome: 'Caneca de cerâmica esmaltada', categoria: 'ceramica', artesa: 'Marta Silva', preco_centavos: 5500, estoque: 10, descricao: 'Caneca de 300 ml modelada à mão, pode ir ao micro-ondas.' },
  { nome: 'Vaso de cerâmica rústico', categoria: 'ceramica', artesa: 'Marta Silva', preco_centavos: 9500, estoque: 5, descricao: 'Vaso de 25 cm com acabamento queimado.' },
  { nome: 'Conjunto de 4 pratinhos de cerâmica', categoria: 'ceramica', artesa: 'Bete Santos', preco_centavos: 18000, estoque: 1, descricao: 'Pratinhos de sobremesa pintados à mão.' },
  { nome: 'Ecobag de tecido reaproveitado', categoria: 'bolsas', artesa: 'Sônia Ribeiro', preco_centavos: 3500, estoque: 20, descricao: 'Feita com retalhos de confecções do bairro.' },
  { nome: 'Bolsa tiracolo de retalhos', categoria: 'bolsas', artesa: 'Sônia Ribeiro', preco_centavos: 9000, estoque: 4, descricao: 'Bolsa forrada com alça regulável e bolso interno.' },
  { nome: 'Necessaire estampada', categoria: 'bolsas', artesa: 'Ana Paula Costa', preco_centavos: 3000, estoque: 12, descricao: 'Necessaire com zíper e forro impermeável.' },
  { nome: 'Sabonete de erva-doce', categoria: 'sabonetes', artesa: 'Lúcia Andrade', preco_centavos: 1500, estoque: 30, descricao: 'Sabonete vegetal de 90 g com óleo essencial.' },
  { nome: 'Kit 3 sabonetes de ervas', categoria: 'sabonetes', artesa: 'Lúcia Andrade', preco_centavos: 4000, estoque: 9, descricao: 'Alecrim, camomila e capim-limão em caixinha de papel semente.' },
  { nome: 'Sabonete esfoliante de café', categoria: 'sabonetes', artesa: 'Ana Paula Costa', preco_centavos: 1800, estoque: 3, descricao: 'Feito com borra de café reaproveitada.' },
];

/** Popula o banco vazio. Retorna false (sem mudar nada) se já houver produtos. */
export function semear(db: Banco, config: Config): boolean {
  const { total } = um<{ total: number }>(db, 'SELECT COUNT(*) AS total FROM produtos')!;
  if (total > 0) return false;
  emTransacao(db, () => {
    for (const produto of PRODUTOS_INICIAIS) criarProduto(db, { ...produto, ativo: true });
    db.prepare('INSERT INTO admins (nome, email, senha_hash) VALUES (?, ?, ?)').run(
      'Coordenação Mãos da Vila',
      config.adminEmail.toLowerCase(),
      gerarHashSenha(config.adminSenha),
    );
    const demo = config.parceiroDemo;
    db.prepare(
      `INSERT INTO parceiros (nome, api_key_hash, api_key_prefixo, webhook_url, webhook_segredo, ativo, criado_em)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
    ).run(demo.nome, hashChave(demo.apiKey), demo.apiKey.slice(0, 10), demo.webhookUrl, demo.webhookSegredo, agoraIso());
  });
  return true;
}
