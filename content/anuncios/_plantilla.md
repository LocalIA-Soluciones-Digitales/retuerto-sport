---
title: Título del anuncio
date: 2027-01-15
category: Club
pinned: false
expires: 2027-02-01
teams: [primer-equipo]
draft: true
excerpt: Resumen de una o dos líneas que aparece en la portada.
image: /fotos/celebracion.webp
imageAlt: Descripción de la foto para quien no puede verla
caption: Pie de foto (qué se ve y, si hace falta, autor de la foto)
author: Redacción SD Retuerto Sport
---

Texto del anuncio en Markdown. Los archivos que empiezan por «_» no se publican: copia este
archivo con otro nombre (el nombre será la dirección del anuncio, p. ej. `inscripciones-2027.md`).

- `pinned: true` lo fija arriba hasta la fecha de `expires`.
- `draft: true` lo oculta hasta que lo cambies a `false`.
- `image` es la foto de portada: súbela a `public/fotos/` y pon su ruta (`/fotos/nombre.webp`).
  `caption` es el pie de foto y `author` la firma (si no se pone, «Redacción SD Retuerto Sport»).
- Usa `## Subtítulo` para dividir el texto y `> frase` para destacar una cita.
- Un anuncio con fecha futura no aparece hasta ese día.
