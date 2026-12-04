# Gestión de cursos académicos — fase 1 (candidata)

No desplegar esta rama ni ejecutar la migración en producción todavía. El curso vigente sigue siendo 2026-2027. La nueva estructura registra un año y sus dos asignaturas sin modificar las filas existentes ni reutilizar el campo legado courses.is_active (actualmente distinto entre ambas webs).

Preparar el curso siguiente es una operación docente en dos pasos: vista previa sin escrituras, confirmación con huella de las fichas y metadatos. En una transacción se crean dos cursos con IDs nuevos, se duplican los textos, formato, fotografías, temáticas y relaciones, y se reinicia exclusivamente el estado de publicación de las copias. Se rechazan vistas previas obsoletas, años repetidos, cursos no consecutivos y usuarios no docentes. Los votos, alumnos, calendarios, propuestas y fichas anteriores no se copian ni se eliminan. La preparación no activa ni archiva nada. Los nombres de los cursos preparados pueden existir en el catálogo legado courses, pero las fichas quedan pendientes y el registro académico preparado solo es visible al profesor.

Antes de publicar:
- Terminar la activación atómica de ambos cursos, bloqueo de modificaciones y votos en archivados (incluidos RPC y clientes antiguos), compatibilidad con el grupo bachillerato_2 sin UUID fijos, y altas/rotación de códigos por año. Auditar funciones y triggers reales de Supabase, rankings y Edge Function de acceso.
- Adaptar ambas webs a catálogo dinámico con año vigente por defecto, selector histórico de solo lectura y administración con vista previa y confirmación; conservar progreso local separado por course_id.
- Integrar AppNotas con año dinámico, calendario propio, revisión de claves locales, exportaciones, suscripciones, visitas y copia/restauración.
- Probar transiciones de sesión, cachés PWA antiguas, aislamiento de alumnos y clasificaciones, rollback y reintentos, Chromium/WebKit, SQL con datos sintéticos. No activar 2027-2028 hasta que el profesor lo solicite expresamente.
- No se ha implementado aún la activación ni la interfaz. La clasificación histórica conjunta es una extensión separada; no mezclar promedios anuales sin definir ponderación.
