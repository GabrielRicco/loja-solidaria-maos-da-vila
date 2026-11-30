/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), o mesmo usado pelo PIX. */
function crc16(texto: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(texto, 'utf8')) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const campo = (id: string, valor: string) => `${id}${String(valor.length).padStart(2, '0')}${valor}`;

/** Gera um "PIX copia e cola" FICTÍCIO no formato EMV do Banco Central. Não serve para pagar nada de verdade. */
export function gerarPixCopiaECola(cobrancaId: string, valorCentavos: number): string {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', `simulador+${cobrancaId}@maosdavila.test`);
  const semCrc =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    campo('54', (valorCentavos / 100).toFixed(2)) +
    campo('58', 'BR') +
    campo('59', 'COOP MAOS DA VILA') +
    campo('60', 'VILA ESPERANCA') +
    campo('62', campo('05', cobrancaId.slice(-25))) +
    '6304';
  return semCrc + crc16(semCrc);
}
