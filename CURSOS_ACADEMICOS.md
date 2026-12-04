# Gestión de cursos académicos

Candidata: no ejecutar en producción hasta aprobar todas las comprobaciones. Se conserva el campo legado courses.is_active porque las dos asignaturas no lo utilizaban como estado anual.

- Catálogo de años y dos asignaturas por año, con estados vigente/preparado/archivado.
- Preparación docente transaccional con vista previa y huella de contenido; fichas y metadatos duplicados con identificadores independientes, todas pendientes. No se copian alumnos, votos, propuestas ni calendarios.
- Actualización de una preparación: solo puede sustituir copias pendientes cuya huella original siga intacta, sin votos, alumnos, propuestas, publicaciones, revisiones ni calendario. Si hay cambios independientes se rechaza; nunca se elimina el año vigente ni uno archivado.
- Activación conjunta: exige que el contenido de la preparación coincida con el vigente; conserva íntegramente los años anteriores. Triggers protegen los registros archivados incluso con clientes antiguos. Permisos de voto de bachillerato_2 vinculados al año y no a UUID fijos.
- Cliente: año vigente por defecto; selector de diccionario y clasificación recarga el contexto completo; archivo de consulta, sin administración ordinaria ni votación; año de calendario AppNotas dinámico. Preferencias locales aisladas por course_id.
- Las altas ordinarias se efectúan en el curso vigente. Alumnos de años anteriores deben cerrar sesión para vincular un código nuevo. La inscripción especial de bachillerato_2 requiere una comprobación separada (no se copian cuentas antiguas).
- La clasificación histórica conjunta no está incluida. Se conserva la clasificación por año.
- No activar realmente el año 2027-2028 hasta que lo decida el profesor. Las pruebas SQL usan únicamente datos sintéticos.
