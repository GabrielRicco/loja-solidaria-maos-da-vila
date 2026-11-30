// Gera os ícones PNG do PWA (192 e 512 px) sem dependências:
// desenha um coração creme sobre fundo terracota e codifica o PNG com zlib.
import fs from 'node:fs';
import zlib from 'node:zlib';

const TERRACOTA = [0xb5, 0x52, 0x3b];
const CREME = [0xfb, 0xf6, 0xee];

const TABELA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = TABELA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function bloco(tipo, dados) {
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dados.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tamanho, corpo, crc]);
}

// Curva do coração: (x² + y² − 1)³ − x²·y³ ≤ 0
function dentroDoCoracao(x, y) {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}

function gerarPng(tamanho) {
  const linhas = [];
  for (let py = 0; py < tamanho; py++) {
    const linha = Buffer.alloc(1 + tamanho * 3); // primeiro byte = filtro 0 (nenhum)
    for (let px = 0; px < tamanho; px++) {
      const x = ((px + 0.5) / tamanho - 0.5) * 3.2;
      const y = (0.5 - (py + 0.5) / tamanho) * 3.2 + 0.15;
      linha.set(dentroDoCoracao(x, y) ? CREME : TERRACOTA, 1 + px * 3);
    }
    linhas.push(linha);
  }
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(tamanho, 0);
  cabecalho.writeUInt32BE(tamanho, 4);
  cabecalho[8] = 8; // 8 bits por canal
  cabecalho[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloco('IHDR', cabecalho),
    bloco('IDAT', zlib.deflateSync(Buffer.concat(linhas))),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

for (const tamanho of [192, 512]) {
  fs.writeFileSync(new URL(`../public/icone-${tamanho}.png`, import.meta.url), gerarPng(tamanho));
  console.log(`public/icone-${tamanho}.png gerado`);
}
