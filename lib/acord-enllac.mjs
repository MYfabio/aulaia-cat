import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Enllaç personal de cada centre per acceptar l acord de dades amb un clic.
 * Porta la clau del centre signada amb PANEL_SECRET: no es pot fabricar ni
 * canviar de centre. El prefix evita que la signatura valgui per a res mes.
 */
const signa = (clau, secret) => createHmac("sha256", secret).update("acord-dades:" + clau).digest("base64url");

export function tokenAcord(clau, secret) {
  if (!secret) throw new Error("Falta PANEL_SECRET");
  return Buffer.from(clau, "utf8").toString("base64url") + "." + signa(clau, secret);
}

/** La clau del centre, o null si l enllaç no es bo. */
export function llegirTokenAcord(token, secret) {
  if (!secret || typeof token !== "string" || token.length > 2000) return null;
  const [cos, mac, ...mes] = token.split(".");
  if (!cos || !mac || mes.length) return null;
  const clau = Buffer.from(cos, "base64url").toString("utf8");
  const bo = Buffer.from(signa(clau, secret));
  const rebut = Buffer.from(mac);
  return bo.length === rebut.length && timingSafeEqual(bo, rebut) ? clau : null;
}
