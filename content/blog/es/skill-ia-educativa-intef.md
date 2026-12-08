---
titol: "Una skill para revisar si tu propuesta con IA cumple las pautas del INTEF"
resum: Una skill gratuita para Claude, basada en la guía oficial del INTEF, que revisa lo que creamos con inteligencia artificial y nos dice qué cumple, qué se puede mejorar y por dónde empezar.
data: 2026-12-08
autor: Fabio Martínez
etiquetes: [IA en educación, INTEF, Claude, Recursos docentes]
apps: []
imatge: /blog/skill-ia-educativa-intef.webp
imatgeAlt: Diagrama en tres pasos. A la izquierda, lo que le das a la skill: una actividad, una rúbrica, una app o las normas del centro. En medio, el decálogo del INTEF revisa la propuesta. A la derecha, lo que devuelve: supervisión docente, pensamiento crítico y privacidad del alumnado, más las tres mejoras prioritarias.
imatgeCredit: Ilustración del autor
original: skill-ia-educativa-intef
---

Seguramente ya os ha llegado la *Guía sobre el uso de la inteligencia artificial en el ámbito educativo* del INTEF. Es un documento muy completo: plantea un decálogo para el buen uso de la IA, analiza retos y medidas para el alumnado, el profesorado y los centros, y propone actividades para trabajar la ética con el alumnado.

El problema es el de siempre: entre clases, programaciones y reuniones, cuesta tener la guía delante cada vez que preparamos algo con IA. Por eso he convertido sus recomendaciones en una **skill** para Claude. Una skill es un paquete de instrucciones que Claude aplica de forma automática cuando trabajamos con IA en un contexto educativo.

## Qué hace

**Revisar.** Le das una actividad, una situación de aprendizaje, una rúbrica, las normas de tu centro o incluso el código de una app, y te devuelve una tabla de cumplimiento con propuestas concretas. Para cada pauta indica si se cumple (✅), si es mejorable (⚠️) o si no se cumple (❌), con el motivo y una propuesta. Al final, las tres mejoras prioritarias para empezar.

**Crear.** Si le pides que genere un material, lo hace ya siguiendo las pautas y añade un breve resumen de cómo las cumple.

Un ejemplo del tipo de resultado que obtienes en modo revisar:

| Pauta | Estado | Propuesta |
|---|---|---|
| Supervisión docente | ✅ Cumple | La nota final la decide el profesor. |
| Pensamiento crítico | ⚠️ Mejorable | Añadir un paso en el que el alumnado verifique las fuentes que da la IA. |
| Privacidad del alumnado | ❌ No cumple | No introducir nombres del alumnado en una herramienta externa; usar iniciales o una herramienta validada por el centro. |

## En qué se basa

- **El decálogo** para el buen uso de la IA: integración sostenible, transparencia, equidad, robustez, privacidad, supervisión humana, compatibilidad humana, bienestar social, aprendizaje colaborativo y reflexión.
- **Los tres perfiles** de la guía: alumnado, profesorado y centro o administración, con sus retos y medidas.
- **Los tres enfoques**: enseñar *para* la IA, *sobre* la IA y *con* la IA.
- **Los temas éticos**: sesgos algorítmicos, deepfakes, dependencia tecnológica, privacidad, equidad y sostenibilidad.
- **Las orientaciones autonómicas**, como las de la Generalitat de Catalunya, cuando trabajas en una comunidad que las tiene.

Además, la skill avisa siempre ante señales de alerta: datos de menores en herramientas sin garantías, calificaciones tomadas solo por IA o actividades en las que la IA hace todo el trabajo.

## Cómo instalarla

**En claude.ai o en la app de escritorio de Claude.** Comprueba que tienes activada la ejecución de código y la creación de archivos en la configuración de capacidades; las skills la necesitan. Ve a la sección de skills, sube el archivo `ia-educativa-intef.skill` que has descargado y asegúrate de que el interruptor de la skill está activado. Si tu centro tiene un plan de equipo, puede que la persona administradora tenga que permitir las skills para toda la organización.

**En Claude Code.** Si ya la has añadido a tu cuenta, se sincroniza sola. Si prefieres instalarla a mano, descomprime el archivo en tu carpeta de skills personales.

## Cómo usarla

No hace falta invocarla: Claude la aplica sola cuando trabajas con IA en educación. Si quieres asegurarte, nómbrala. Por ejemplo:

> Usa la skill ia-educativa-intef en modo revisar sobre esta situación de aprendizaje de 3º de ESO. Devuélveme la tabla de cumplimiento y las 3 mejoras prioritarias.

> Crea una actividad para 1º de Bachillerato en la que el alumnado use IA generativa para analizar una obra de arte, siguiendo las pautas del INTEF.

También sirve para revisar una app antes de usarla con alumnado: puedes pedirle que compruebe qué datos recoge, a qué servicios de IA los envía y si alguna decisión la toma la IA sin revisión docente, sin que cambie el código.

## Importante

Esta skill es una **adaptación personal y no oficial** de la guía del INTEF. No está avalada por el INTEF ni por el Ministerio. Es una ayuda para reflexionar y mejorar nuestras propuestas, pero no sustituye al criterio docente ni al asesoramiento en protección de datos de tu administración educativa.

## Licencia y atribución

La guía del INTEF (Ministerio de Educación, Formación Profesional y Deportes, 2024) se publica con licencia Creative Commons Reconocimiento-CompartirIgual 4.0. La skill es una obra derivada y se comparte con la misma licencia: puedes usarla, adaptarla y compartirla, citando la fuente y manteniendo la licencia.

Existe una versión 2.0 de la guía (septiembre de 2026). La skill irá incorporando sus novedades.

¿La has probado? ¿Echas algo en falta? Cualquier mejora es bienvenida.
