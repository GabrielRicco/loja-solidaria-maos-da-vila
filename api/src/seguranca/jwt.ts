import { SignJWT, jwtVerify } from 'jose';

export type AdminLogado = { id: number; nome: string; email: string };

const chave = (segredo: string) => new TextEncoder().encode(segredo);

export function emitirToken(admin: AdminLogado, segredo: string): Promise<string> {
  return new SignJWT({ nome: admin.nome, email: admin.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(admin.id))
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(chave(segredo));
}

export async function verificarToken(token: string, segredo: string): Promise<AdminLogado> {
  const { payload } = await jwtVerify(token, chave(segredo), { algorithms: ['HS256'] });
  return { id: Number(payload.sub), nome: String(payload.nome), email: String(payload.email) };
}
