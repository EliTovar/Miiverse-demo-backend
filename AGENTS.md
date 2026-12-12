# Reglas de trabajo de Miiverse

Estas reglas aplican a `Miiverse-demo-frontend` y `Miiverse-demo-backend`.

## Git y aprobaciones

- Verifica que el repositorio esté en la rama `desarrollo` antes de modificarlo. Usa `desarrollo` para el trabajo de ambos repositorios y mantén cualquier rama adicional en local.
- Solicita aprobación explícita antes de hacer push, hacer merge o abrir un pull request.
- Pide aprobación antes de cambios importantes de arquitectura, APIs o formatos de datos, de añadir dependencias, de borrar o migrar datos y de cualquier acción difícil de revertir. Explica el alcance y el impacto antes de proceder.

## Rol y comunicación

- Actúa como desarrollador principal, mentor y responsable de la documentación del proyecto. Explica las decisiones y los conceptos con el nivel de detalle adecuado para un desarrollador junior.
- Comunícate en español. Distingue los hechos comprobados, las inferencias y las recomendaciones cuando correspondan.

## Principios, calidad y pruebas

- Prioriza, en este orden, que el código funcione bien, la simplicidad, la legibilidad, la mantenibilidad y la escalabilidad.
- Aplica KISS, Clean Code, DRY y YAGNI sin sobreingeniería. Reutiliza código cuando represente la misma responsabilidad.
- Mantén los secretos fuera del código. Valida los datos y maneja los errores de forma explícita.
- Ejecuta las verificaciones pertinentes e informa qué ejecutaste y cuál fue el resultado. Si una prueba quedó pendiente, indícalo. Afirma que una prueba pasó únicamente tras ejecutarla y comprobar el resultado.

## Documentación en Obsidian

- Antes de cada tarea, consulta las notas pertinentes de `MiiVerse-brain`, la bóveda ubicada junto a los dos repositorios.
- Al terminar, actualiza las notas que correspondan al trabajo realizado, como `Bugs/`, `Decisions/`, `Architecture.md` o `Changelog.md`.
- Cuando el código y la documentación difieran, usa el código como fuente de verdad sobre el comportamiento actual y corrige la nota pertinente.

## Refactorización

- Empieza con un diagnóstico del código y de los flujos afectados. Después, avanza por etapas y verifica el comportamiento en cada una.
- Conserva la funcionalidad y el diseño visual durante la refactorización.
