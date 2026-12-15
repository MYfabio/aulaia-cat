# Butlletí quinzenal

- **Interruptor:** `BUTLLETI_ACTIU=si`. Sense aquesta variable no surt la casella al formulari, no s'envia a cap subscriptor i els correus de servei surten sense enllaç de baixa. Sí que es poden preparar esborranys i enviar proves a l'administrador.
- **Alta:** casella sense marcar a `/alta` i `/es/alta`. La subscripció només s'activa quan la persona confirma l'adreça des del correu. Les altes que arriben pel formulari d'una altra app no hi apunten ningú.
- **Qui ja té compte:** s'hi pot apuntar a `/butlleti` i `/es/butlleti` (404 amb l'interruptor apagat), amb confirmació per correu. En encendre'l, cal enllaçar-la des del peu del web.
- **Enviament:** sempre des de `/panel/butlleti`, amb confirmació. `BUTLLETI_MAX_DIA` (60 per defecte) deixa marge per a les altes dins del topall diari de Resend.
- **Baixa:** `/api/butlleti/baixa?t=<token>`. Obrir-la només pregunta; la baixa la fa el botó, o el de Gmail i Outlook. Treu el butlletí i el bloc d'altres projectes dels correus de servei, mai els avisos del compte.
- **Articles:** fins a 4 dels últims 35 dies que no hagin sortit a cap butlletí enviat. Si no n'hi ha cap, no es prepara res.
- **Cada quinze dies:** flux d'n8n (dies 1 i 15) que prepara l'esborrany i n'envia la prova al propietari. Es crea apagat amb `scripts/butlleti/crea-flux.mjs`.
- **Proves:** capçalera de `scripts/butlleti/proves.test.mjs`.

## Abans d'encendre'l

1. Revisar i publicar el text nou de protecció de dades (esborrany fora del repositori).
2. Posar `BUTLLETI_ACTIU=si` a Railway.
3. Crear i encendre el flux d'n8n, i actualitzar `lib/automatitzacions.mjs`.

Els centres que ja tenien l'alta validada **no** s'hi afegeixen: no ho van demanar.
