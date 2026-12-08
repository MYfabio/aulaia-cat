---
titol: "Una skill per saber si la teva proposta amb IA compleix les pautes de l'INTEF"
resum: Una skill gratuita per a Claude, basada en la guia oficial de l'INTEF, que revisa el que creem amb intel·ligència artificial i ens diu què compleix, què es pot millorar i per on començar.
data: 2026-12-08
autor: Fabio Martínez
etiquetes: [IA a l'educació, INTEF, Claude, Recursos docents]
apps: []
imatge: /blog/skill-ia-educativa-intef.webp
imatgeAlt: Diagrama en tres passos. A l'esquerra, el que li dones a la skill: una activitat, una rúbrica, una app o les normes del centre. Al mig, el decàleg de l'INTEF revisa la proposta. A la dreta, el que retorna: supervisió docent, pensament crític i privacitat de l'alumnat, més les tres millores prioritàries.
imatgeCredit: Il·lustració de l'autor
---

Seguríssimament ja us ha arribat la *Guia sobre l'ús de la intel·ligència artificial en l'àmbit educatiu* de l'INTEF. És un document molt complet: proposa un decàleg per a l'ús responsable de la IA, analitza reptes i mesures per a l'alumnat, el professorat i els centres, i proposa activitats per treballar l'ètica amb l'alumnat.

El problema és el de sempre: entre classes, programacions i reunions, costa tenir la guia al davant cada vegada que preparem alguna cosa amb IA. Per això he convertit les seves recomanacions en una **skill** per a Claude. Una skill és un paquet d'instruccions que Claude aplica de manera automàtica quan treballem amb IA en un context educatiu.

## Què fa

**Revisar.** Li dones una activitat, una situació d'aprenentatge, una rúbrica, les normes del teu centre o fins i tot el codi d'una app, i et torna una taula de compliment amb propostes concretes. Per a cada pauta indica si es compleix (✅), si és millorable (⚠️) o si no es compleix (❌), amb el motiu i una proposta. Al final, les tres millores prioritàries per començar.

**Crear.** Si li demanes que generi un material, el fa ja seguint les pautes i afegeix un breu resum de com les compleix.

Un exemple del tipus de resultat que obtens en mode revisar:

| Pauta | Estat | Proposta |
|---|---|---|
| Supervisió docent | ✅ Compleix | La nota final la decideix el professor. |
| Pensament crític | ⚠️ Millorable | Afegir un pas en què l'alumnat verifiqui les fonts que dona la IA. |
| Privacitat de l'alumnat | ❌ No compleix | No introduir noms de l'alumnat en una eina externa; fer servir inicials o una eina validada pel centre. |

## En què es basa

- **El decàleg** per a l'ús responsable de la IA: integració sostenible, transparència, equitat, robustesa, privacitat, supervisió humana, compatibilitat humana, benestar social, aprenentatge col·laboratiu i reflexió.
- **Els tres perfils** de la guia: alumnat, professorat i centre o administració, amb els seus reptes i mesures.
- **Els tres enfocaments**: ensenyar *per a* la IA, *sobre* la IA i *amb* la IA.
- **Els temes ètics**: biaixos algorítmics, deepfakes, dependència tecnològica, privacitat, equitat i sostenibilitat.
- **Les orientacions autonòmiques**, com les de la Generalitat de Catalunya, quan treballes en una comunitat que en té.

A més, la skill avisa sempre davant de senyals d'alerta: dades de menors en eines sense garanties, qualificacions preses només per la IA o activitats en què la IA fa tota la feina.

## Com instal·lar-la

**A claude.ai o a l'app d'escriptori de Claude.** Comprova que tens activada l'execució de codi i la creació de fitxers a la configuració de capacitats; les skills la necessiten. Ves a la secció de skills, puja el fitxer `ia-educativa-intef.skill` que has descarregat i assegura't que l'interruptor de la skill està activat. Si el teu centre té un pla d'equip, potser cal que l'administració permeti les skills per a tota l'organització.

**A Claude Code.** Si ja l'has afegit al teu compte, es sincronitza sola. Si prefereixes instal·lar-la a mà, descomprimeix el fitxer a la carpeta de skills personals.

## Com fer-la servir

No cal invocar-la: Claude l'aplica sola quan treballes amb IA en educació. Si vols assegurar-te, anomena-la. Per exemple:

> Usa la skill ia-educativa-intef en mode revisar sobre aquesta situació d'aprenentatge de 3r d'ESO. Torna'm la taula de compliment i les 3 millores prioritàries.

> Crea una activitat per a 1r de Batxillerat en què l'alumnat faci servir IA generativa per analitzar una obra d'art, seguint les pautes de l'INTEF.

També és útil per revisar una app abans de fer-la servir amb alumnes: pots demanar-li que comprovi quines dades recull, a quins serveis d'IA els envia i si alguna decisió la pren la IA sense revisió docent, sense que canviï el codi.

## Important

Aquesta skill és una **adaptació personal i no oficial** de la guia de l'INTEF. No està avalada per l'INTEF ni pel Ministeri. És una ajuda per reflexionar i millorar les nostres propostes, però no substitueix el criteri docent ni l'assessorament en protecció de dades de la teva administració educativa.

## Llicència i atribució

La guia de l'INTEF (Ministeri d'Educació, Formació Professional i Esports, 2024) es publica amb llicència Creative Commons Reconeixement-CompartirIgual 4.0. La skill és una obra derivada i es comparteix amb la mateixa llicència: la pots fer servir, adaptar i compartir, citant la font i mantenint la llicència.

Existeix una versió 2.0 de la guia (setembre de 2026). La skill n'anirà incorporant les novetats.

Si la proves, em diràs què hi trobes a faltar. Qualsevol millora és benvinguda.
