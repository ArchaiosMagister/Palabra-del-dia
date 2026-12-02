# Protección y recuperación del diccionario
## Copia de fichas (versión 1)
Exportación por curso, en JSON, de todas las palabras explicadas y pendientes, con identificadores de palabra y de ficha, texto original, fotografía, estado y fecha de publicación. La lectura paginada comprueba recuento e identidad y se repite para detectar cambios concurrentes. No es una instantánea transaccional del servidor ni una copia integral de Supabase.
## Comprobación
El archivo se procesa localmente y se coteja con el curso actual. El resultado diferencia fichas idénticas, ausentes, modificadas, conflictos de identidad y fichas existentes solo en la web. No se envía el archivo a ningún servidor ni se ejecutan escrituras. No se ejecuta HTML del archivo. El tamaño máximo admitido es 256 MB.
## Restauración real: requisitos pendientes
La función de alta existente genera nuevos identificadores. No se debe usar para restaurar fichas históricas. Una futura operación de restauración debe ser transaccional, preservar ambos UUID y las fechas, no borrar registros ni sustituir datos en conflicto, validar permisos docentes en servidor y verificar claves foráneas, palabras compartidas, duplicidades y compatibilidad con los votos. Antes de desplegarla debe existir una copia integral del proyecto y una prueba de recuperación fuera de producción. Las copias de diccionario no incluyen votos, alumnado, credenciales ni calendario.

## Versión 2 de las copias (candidata)
Cuando están instaladas ambas tablas de metadatos, la exportación incluye también las temáticas y relaciones recíprocas por identificador original. La comparación acepta las versiones 1 y 2. Solo se exporta la versión 1 cuando ambas tablas aún no existen; otros fallos de lectura abortan la exportación. La migración de metadatos sigue sin aplicar en producción y debe probarse con los roles reales y una copia de la base antes de publicar.

## Programación local del sorteo
El plan se guarda aparte por curso en localStorage, no modifica registros del servidor ni dispara publicaciones. La copia del diccionario añade un campo opcional `planning` (versión interna 1) y el comparador informa de diferencias sin aplicar cambios. Las reservas futuras y exclusiones quedan fuera del sorteo condicionado; las reservas vencidas o del día prevalecen (primero la más antigua), y luego las prioridades. El modo sin restricciones permite ignorar explícitamente el plan. La fecha se interpreta en Europe/Madrid. No sincroniza entre dispositivos ni reemplaza un calendario lectivo de AppNotas.
