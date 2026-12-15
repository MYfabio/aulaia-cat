// Codi del node «Prepara el butlletí» del flux d'n8n «Butlletí quinzenal» (dies 1 i 15 a les 8:00, Europe/Madrid).
// Només prepara l'esborrany i n'envia la prova al propietari.
const crypto = require('crypto');
const cos = JSON.stringify({ data: new Date().toISOString() });
const sig = crypto.createHmac('sha256', $env.AULAIA_WEBHOOK_SECRET || '').update(cos).digest('hex');
const r = await this.helpers.httpRequest({ method: 'POST', url: 'https://www.aulaia.cat/api/butlleti/preparar', body: cos, json: false, timeout: 90000, returnFullResponse: true, ignoreHttpStatusErrors: true, headers: { 'content-type': 'application/json', 'x-aulaia-signature': sig } });
if (r.statusCode !== 200) throw new Error('aulaia.cat ha respost ' + r.statusCode);
return [{ json: typeof r.body === 'string' ? JSON.parse(r.body) : r.body }];
