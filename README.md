# Palabra del día
Web que permite ver y puntuar distintas palabras o expresiones interesantes explicadas en las clases de Latín y Griego del IES Veles e Vents de Torrent. Contiene un sistema de votaciones anónimo que muestra cuál ha sido la palabra más popular en cada curso y año académico.

Proyecto convertido a web con IA, pero a partir de contenido propio.

1.º de Bachillerato:

https://archaiosmagister.github.io/Palabra-del-dia/

<img width="300" height="300" alt="qr-code" src="https://github.com/user-attachments/assets/b85ef6d8-f189-4a63-9601-8743f721f16b" />

4.º de ESO:

https://archaiosmagister.github.io/Palabra-del-dia/4eso/

<img width="300" height="300" alt="qr-code (1)" src="https://github.com/user-attachments/assets/21690a70-c1f9-4693-9f80-71e08a422dba" />


## Versión de referencia 1.0

Versión de referencia del **10 de noviembre de 2026**, con ambos sitios PWA estabilizados y comprobaciones automáticas de sintaxis, manifest, caché y contraste.

- [Notas de la versión 1.0](RELEASE_NOTES_1.0.md)
- [Auditoría y límites conocidos](AUDITORIA_1.0.md)
- [Pruebas automáticas](.github/workflows/smoke.yml)
- [Rama estable 1.0](https://github.com/ArchaiosMagister/Palabra-del-dia/tree/release/v1.0)

Las correcciones posteriores pueden desarrollarse en `main` sin modificar la rama de referencia. Los votos y los códigos de acceso siguen almacenados en Supabase, no en el repositorio.

## Estilo Cristal en ambas ediciones
En Personalizar aspecto → Estilo de la interfaz se puede elegir Clásico, Cristal o Automático. Clásico permanece por defecto; cada edición guarda una preferencia visual local independiente (Bachillerato/4.º ESO), sin modificar los perfiles de acento por usuario. El motor MIT original y la superficie ScholaGlass DOM 0.1.0-rc.1 se distribuyen en dos copias locales idénticas bajo `glass-b8da04a1455062b0`, sin depender de Schola ni una CDN óptica. Las salidas engine.js/dom-snapshot.js corresponden a la compilación reproducible validada de Valentia (Node 22.23.5, 2264b575/66098f11). `node scripts/check-palabra-glass.mjs` comprueba las fuentes, todos los blobs, ambas copias y el precaché; el directorio deriva del hash de su manifiesto. La lente lee la selección nativa de la navegación y el botón Actualizar web recibe óptica. Se conservan tema, acentos y controles; todos los diálogos (incluida proyección y QR) suspenden óptica. No se capturan fichas, alumnos, códigos, formularios, rankings ni contenido docente. No se modifican autenticación, llamadas Supabase, datos, votos, publicaciones, permisos, SQL, ni la lógica de la aplicación. La PWA sigue usando red primero para HTML; solo se añaden recursos ópticos públicos por coincidencia exacta de URL a las dos cachés propias, sin guardar respuestas dinámicas ni interceptar otra edición. El motor óptico se puede cargar desde la caché instalada, lo cual no convierte las funciones de datos que requieren red en offline. Se mantiene la sincronización de shells; no se cambia hosting. Sin Sweep. Pendiente CI completa.

Se amplía el servidor de pruebas local con una lista explícita de recursos estáticos, conservando el SDK simulado (sin tocar el servicio de datos real). La suite existente se ejecuta con Cristal activo para docente y alumno en ambas ediciones. Se instala su worker en loopback, se bloquea la recuperación HTTP de módulos ópticos antes de la primera activación y se comprueba que proceden de su caché. Se prueban píxeles en Chromium, navegación a 320 px, suspensión al proyectar, y vuelta a Clásico con votos y diccionario intactos. Se mantienen los ensayos existentes de seguridad y SQL. Pendiente CI completa.


### Segunda fase de Cristal

Acabado ampliado a las fichas públicas del diccionario, modo repaso, filtros, selector de color y navegación. Las fichas visibles reciben una entrada breve y los controles no destructivos responden a pulsación y reflejo. Las palabras y los textos de respuesta del repaso utilizan el muelle original con giro moderado de 8 grados, sin duplicar contenidos, cambiar valoraciones ni capturar fotos. Se conserva el selector nativo y el foco. Contornos inertes con recorte propio en navegación y paleta; la tinta de la pestaña activa usa la tinta principal del tema para preservar contraste con cualquier acento, manteniendo el fondo y borde del color elegido. Hasta dos lentes WebGL en cabecera, cinco animaciones y dos contornos. El shader recibe material procedural según tema, color y geometría, sin leer DOM ni datos. Se suspende toda la capa con cualquier diálogo (proyección, fichas, QR, acceso), en pestañas ocultas y con preferencias de accesibilidad. No se toca ninguna lógica de datos, votos, publicaciones, autenticación, edición docente, SQL o permisos.

La distribución inmutable `glass-a7878b0fe48f2f89` se instala con manifiesto Git comprobable y dos copias idénticas. Se conserva la carpeta anterior para clientes con el HTML previo; el nuevo SW v28 solo precachea el inventario exacto nuevo y conserva ámbitos y filtros originales. Se ha cotejado la sincronización de ambas ediciones. La prueba ampliada utiliza únicamente los datos ficticios del SDK de pruebas y verifica color, geometría, tarjetas, repaso, conservación de votos y proyección intacta. Pendiente CI completa.

La primera auditoría de la segunda fase detectó que el adaptador exigía aria-current antes de la primera navegación, mientras el HTML inicial declara únicamente .active. El selector ahora coincide exactamente con la superficie original, excluye controles ocultos y se prueba al arrancar. La prueba desplaza la cabecera a la vista antes de exigir píxeles ópticos; al restaurar el color original comprueba el acento previo real. El paquete provisional nunca publicado se sustituye, conservando el paquete de producción anterior.


### Cristal: tercera fase de ambas ediciones

Se aplica la llegada original ARRIVE de GlassToast (omega 16, zeta .6) al aviso nativo de actualización, exclusivamente mediante su visibilidad, sin leer ni sustituir sus mensajes. Los rótulos, el role status y las acciones de comprobación/recarga conservan su controlador. La tarjeta del diccionario usa el doble sombreado de GlassCard como adaptación CSS, con acabado oscuro más moderado; no se añade WebGL a fichas, respuestas, votaciones o datos privados. Las dos lentes existentes se etiquetan por tema y acento fijo: CSS oculta inmediatamente una paleta obsoleta, manteniendo el fondo nativo, y se reconstruye el lienzo si el controlador de actualización retira sus hijos. Pruebas reales de guardas, aviso nativo, ambas lenguas/cursos, contraste, aislamiento de cachés y reversibilidad. Nueva carpeta inmutable `glass-4a4e1ecdad53ed49`, cachés v32; las anteriores se conservan para workers instalados. HTML y SW solo cambian sus referencias ópticas/versiones. Sin tocar scripts funcionales, Supabase ni SQL. Pendiente CI completa.


### Reposo óptico de las dos ediciones

Se comparte bindNativePress con Studio e0658f1, adaptación de la política validada en Syntaxis bcc5067. Liberaciones inactivas o ajenas, pulsaciones duplicadas y botones secundarios no solicitan render. Se conserva la expansión óptica al pulsar y el clic/toque nativos. Prueba determinista y descriptor real con cada edición offline en Chromium/WebKit. Nueva carpeta inmutable `glass-4dd3fefa67fdd49d`, cachés v33; recursos anteriores retenidos. Cotejo exacto de paridad entre ambas ediciones. No se toca la lógica docente, Supabase, respuestas, votaciones ni motor MIT. Nueva CI pendiente; no se ha medido autonomía física.


### Auditoría del aviso de actualización en WebKit

La CI posterior a la integración v33 (48814137113) superó Chromium, smoke y recuperación de datos, pero WebKit agotó el tiempo al esperar el atributo transitorio del aviso de actualización (línea 349 de la prueba). La comprobación anterior comenzaba después de scrollIntoViewIfNeeded y podía perder los 440 ms de entrada. Se arma el observador antes de revelar el aviso y se registra su duración efectiva; se espera ausencia de otras entradas antes del estímulo y se añade diagnóstico si no comienza. Se conserva la prueba de texto, role, limpieza y trabajo offline, sin modificar HTML, cachés, superficie ni comportamiento de producción. Nueva CI pendiente; la hipótesis de carrera se confirmará con las pruebas, no se presupone que todo fallo temporal sea inocuo.

### Cristal: quinta fase, pulso táctil de las dos ediciones

El botón de actualización de cada edición incorpora el eco PULSE de 160 ms de GlassLayer, adaptado mediante los bloques ya validados de Libellus Studio #17 (b44d221). Se mantiene la selección nativa de navegación, sin PULL, captura del puntero, desplazamiento del área táctil ni clic sintético. Se cancela en arrastre superior a 10 px, cancelación, scroll, resize, invisibilidad, pérdida de foco, deshabilitación y movimiento reducido. No se toca el código funcional, la autenticación, las fichas, la proyección ni el backend. Las dos ediciones usan la carpeta inmutable glass-7747e41d3900ad93 con manifiesto Git verificado; se retienen las anteriores. Cachés separadas v34. Pruebas numéricas y de descriptor montado en ambas ediciones, más la auditoría funcional existente. Pendiente CI completa y revisión visual.

### Cristal: sexta fase, GlassDialog de fichas públicas

En ambas ediciones, la ficha pública del diccionario usa la curva de llegada exacta del GlassDialog upstream bd3f621 (21 muestras, escala .92→1, 600 ms), aplicada exclusivamente a un contorno de cristal inerte y recortado. No se escala, difumina, clona ni captura la ficha. El resto de la interfaz sigue en suspensión clásica con las lentes GPU desmontadas durante cualquier diálogo. Solo se permite el contorno tras abrir una ficha del catálogo nativo y si no contiene estadísticas privadas del profesor; se excluyen otros diálogos, QR, proyección y operaciones sobre votos. Limpieza al cerrar, interactuar, desplazar, redimensionar, perder visibilidad o cambiar tema/acento/estilo; movimiento reducido sin efecto. Pruebas numéricas y de aperturas reales a 390 px en Chromium y WebKit, dimensiones, scrollHeight, foco, ausencia de GPU, datos de prueba intactos y reducción de movimiento. Nueva distribución inmutable glass-ba5f41770d09768b con manifiesto común, recursos anteriores conservados y cachés v35. Se cotejan los 19 objetos de la distribución anterior; la aplicación y el backend no se modifican. Pendiente CI completa y revisión visual.

### Cristal: séptima fase, GlassInput/GlassSearch y GlassPopover de apariencia

Ambas ediciones reciben el reflejo direccional CSS validado en Schola #213: línea .85px/.13, luz de cara .25 y de borde .75 (atenuada en oscuro), offset limitado a ±3/±2px. Solo los selectores públicos de tema, estilo, curso, orden, temática, historial y ranking y la búsqueda del diccionario; conserva teclado, flecha, valor, foco, geometría y colores. No es el shader original de campo ni se leen valores, códigos, fechas, votos o datos privados. GPU suspendida durante escritura. El desplegable nativo Personalizar aspecto conserva su apertura inmediata y sus controles; solo un contorno inerte crece desde su resumen con los tres resortes MORPH de GlassPopover, trasladados de AppNotas #104, 650 ms. Se limpia en cierre, interacción, scroll, resize, cambio de tema/estilo, diálogo, invisibilidad o reducción de movimiento. Pruebas numéricas y navegador de búsqueda real, geometría, foco, cancelación, apertura y datos ficticios intactos en Chromium/WebKit. Nueva distribución inmutable glass-75acc248cf619f6a, recursos anteriores conservados, manifiesto común y caché v36 en ambas ediciones. No se toca la lógica docente ni el backend. Pendiente CI completa y revisión visual.

#### Auditoría WebKit de la séptima fase

La ejecución 48868462577 superó smoke, recuperación y Chromium, pero WebKit agotó el plazo en el primer offset del buscador enfocado. Se elimina una posible carrera de la propia prueba: estabilizar el rectángulo y visualViewport durante seis fotogramas, despachar el PointerEvent con clientX/Y obtenidos del rectángulo vivo y exigir el mismo desplazamiento (>2 px a cada lado), diferencia de sombras, geometría, foco, valor y cancelación. Se conserva la cancelación real al desplazar la página. Diagnóstico de estado visual y geometría (sin contenido) si persiste. No se modifican los recursos distribuidos ni se rebajan las exigencias; nueva CI pendiente para determinar si existe un problema del adaptador.


### Cristal: octava fase, GlassSwitch y barrido local de cabecera

El filtro Solo favoritos del diccionario usa un solo gradiente sobre su checkbox nativo y el resorte de GlassSwitch (omega 15, zeta .7, 650 ms), ya probado en ScholaClassica y Studio. Conserva etiqueta, foco, teclado, checked, disabled, indeterminate y filtro real. No se animan casillas de recuperación, administración o votación. El subrayado fijo del título incorpora una banda de luz de 720 ms al cambiar tema o acento, inspirada en el fallback GlassSweep; no es una captura ni transición de la página completa. Se cancela en scroll, resize, cambio de estilo, invisibilidad, diálogo o movimiento reducido. Pruebas numéricas y reales de tema, dimensiones, foco, filtrado y votos ficticios intactos en ambos cursos y navegadores. Distribución inmutable glass-ad32344ba718692d, identificada por el prefijo del blob del manifiesto, recursos anteriores conservados, cachés v37. Sin modificar lógica funcional, autenticación, datos ni backend. Pendiente CI completa y revisión visual.


#### Auditoría de recuperación del interruptor tras cerrar una ficha

La ejecución 48984588694 aprobó smoke y recuperación, pero WebKit leyó appearance:auto inmediatamente después de cerrar la ficha; Chromium agotó el plazo al comparar la posición final con la muestra tomada tras el primer cierre. El adaptador recupera Cristal en requestAnimationFrame. La auditoría ahora activa la pestaña del alumno, espera la recuperación de Cristal y el reposo del interruptor tras cada cierre, y exige un transitionrun real de background-position en las dos direcciones, además del foco, dimensiones, filtrado y estado final idéntico. Se añade diagnóstico de recuperación. No cambia la distribución inmutable ni la lógica de favoritos; la nueva CI determinará si el fallo se limitaba al instante de medida.


### Cristal: novena fase, continuidad elástica de navegación y paleta

Las dos ediciones conservan los contornos GlassTabs/GlassFilters de 440 ms y el resorte slide del motor MIT fijado. Un nuevo destino parte del rectángulo pintado antes de cancelar el resorte anterior. En la paleta de acento, el controlador nativo reconstruye los botones sincrónicamente: se toma una muestra geométrica previa al click real, con ordinales visuales, clave de paleta y caducidad inferior a 440 ms, para recuperar solo la trayectoria decorativa. No se lee un nodo desconectado ni identidad, palabras, votos o registros docentes. Los cambios de dimensiones, tema, editor, diálogo, invisibilidad o accesibilidad ajustan sin movimiento. Se conservan semántica, foco, acciones y límites de dos contornos. Prueba numérica de geometría y caducidad, más selección real interrumpida a 110 ms en barra y paleta, con umbral 1,5 px, ambas ediciones y navegadores. Distribución inmutable glass-54f5c1c3ab5db226, identificada por el prefijo del blob del manifiesto; recursos antiguos intactos, cachés v38. Pendiente CI completa y revisión visual.


#### Auditoría WebKit de reconstrucción de la paleta

La ejecución 48990595050 aprobó Chromium, smoke y recuperación, pero WebKit agotó el plazo esperando el primer resorte de la paleta. No se confirmó la causa exacta. La muestra ahora se obtiene al inicio del gesto y también en click de captura (incluido teclado). Se mantiene la cancelación en diálogos, movimiento reducido, foco de edición, geometría incompatible y vigencia máxima de 440 ms. Si el contorno anterior estaba inequívocamente en reposo, su rectángulo final es también una fuente exacta; una trayectoria cancelada o en curso nunca usa ese destino como sustituto. La prueba espera seis fotogramas de geometría estable y añade diagnóstico de eventos, foco y rectángulos; conserva los dos resortes reales y el umbral 1,5 px. Nueva distribución glass-dec49818a84648e5, cachés v38 (la candidata anterior no se publicó). Se retira únicamente la distribución de borrador sustituida; todos los paquetes de main se mantienen. Pendiente nueva CI.


#### Geometría estable del selector de colores

La ejecución 48991304938 volvió a aprobar smoke, recuperación y Chromium. El diagnóstico de WebKit mostró una altura inicial de 87 px en la primera fila frente a 76 px en la nueva selección y una cuadrícula final de 244 px. El resorte debe ajustarse sin animación cuando el grupo cambia de tamaño, por lo que se conserva esa protección. Se reserva el mismo borde de 2 px en todos los botones de la paleta Cristal y se elimina el pseudo-elemento vacío de la muestra original seleccionada, que podía crear una segunda celda de grid. Filas de altura uniforme, con mínimo de 76 px y crecimiento según texto, sin reducir fuente ni impedir la envoltura. La prueba exige ahora también estabilidad del ancho y alto del grupo durante las dos selecciones. Nueva distribución glass-c902a77bc22497a1, cachés v38; se retira exclusivamente la distribución de borrador sustituida. Pendiente CI completa.


### Cristal: décima fase, reflejo direccional de las tarjetas del diccionario

Se añade una variante CSS del borde luminoso GlassCard (±5/4 px, 210 ms) en los botones de catálogo público que abren una ficha. Conserva fondo, tipografía, contorno, foco, sombras dobles de luz y oscuridad y área pulsable; no añade transformación ni captura el contenido. Se excluyen fichas pendientes de voto, repaso, administración, campos, diálogos y animaciones de llegada. Un único seguidor de puntero; se limpia al salir, activar el botón, cambiar el foco, desplazar, redimensionar, cambiar tema/acento/estilo, ocultar la página o reducir movimiento. Pruebas numéricas y reales con dos esquinas, sombra calculada, geometría, fondo, tinta y cancelación táctil, sin modificar datos ficticios. Distribución inmutable glass-9dd1783e4a5efffe idéntica en ambas ediciones, conservando todos los paquetes históricos, cachés v39 independientes. No se toca la lógica docente, autenticación ni backend. Pendiente CI completa y revisión visual.


### Cristal: undécima fase, llegada escalonada de fichas del diccionario

Se sustituye la antigua entrada de opacidad de las tarjetas por el contorno decorativo de GlassCard probado en Valentia #26: 520 ms, separación de 55 ms, máximo tres fichas visibles y presupuesto conjunto de cinco movimientos. El borde inerte se recorta a la tarjeta; no se transforma el texto, no se añade otro shader ni se altera la acción nativa. Se restringe a las fichas del diccionario, sin consultar identificadores, puntuaciones o datos docentes. Se cancela en interacción, escritura, cambio de filtro, scroll, resize, cambio de tema/acento/estilo, diálogo, invisibilidad y accesibilidad. No se repite al filtrar o escribir. Las fichas pendientes de voto y el repaso mantienen sus efectos previos. Pruebas numéricas y reales con datos ficticios en las dos ediciones, Chromium/WebKit, geometría, inercia, escalonamiento, filtro, conservación de datos y captura. Distribución inmutable glass-07b24f202a065e64 idéntica en ambas ediciones, cachés v40 independientes, paquetes anteriores conservados. No se toca la lógica docente ni el backend. Pendiente CI completa y revisión visual.

La primera CI de esta fase superó smoke y recuperación, pero contó cuatro muestras al armar la auditoría antes de completar una llegada inicial pendiente. Se delimita la prueba a un regreso real al diccionario y se conserva la comprobación de geometría, número de tarjetas y escalonamiento. El estado de la llegada se vincula ahora al identificador de sección nativa: un diálogo, la pérdida de visibilidad, el movimiento reducido o la escritura consumen la llegada pendiente sin rearmarla. Se prueba también la reselección de la misma sección. Pendiente nueva CI.


### Cristal: duodécima fase, reflejo de los mandos públicos sin WebGL

El Diccionario, Clasificación general y Actualizar web reciben el reflejo interior direccional de la fase 10 con ±5/4 px y 210 ms únicamente cuando no hay óptica lista en el control o su ancestro. Se conserva el fondo y las sombras de selección/actualización originales; la sombra de reflejo es transparente en reposo. Se excluyen opciones docentes, votación, repaso, proyección, diálogos, controles deshabilitados y actualización ocupada. Se suspende durante el resorte de selección, incluido el intervalo entre el cambio nativo y el siguiente render, escritura, apertura de diálogo/panel, foco/clic, scroll/arrastre, resize, cambio de tema/acento/estilo y movimiento reducido. Se reutiliza el seguimiento de puntero; sin ampliar las lentes ni modificar datos, votos o lógica académica. Prueba numérica y real en los dos cursos y navegadores con contexto sin WebGL, sombra de dos esquinas, geometría, rótulo, foco, toque cancelado, exclusión durante resorte y datos íntegros. Nueva distribución inmutable `glass-88589e3cef441761` en ambas ediciones y cachés v41; se conservan las distribuciones anteriores. Pendiente CI completa y revisión visual.

La prioridad del selector compuesto de activación y del botón Actualizar web se ha igualado a la de la regla base para evitar la sombra transparente detectada en Valentia #27. Se verifica el selector y la sombra calculada de los controles; se mantiene la distribución anterior publicada intacta.


### Cristal: decimotercera fase, eco táctil público sin WebGL

Se adapta el eco CSS validado en Valentia #28 y Syntaxis #15, usando createTouchTap y la duración PULSE=.16 s del motor MIT fijado. Únicamente Diccionario, Clasificación general y Actualizar web, sin lente montada en el control ni su ancestro y con estado fallback. Un toque breve entre fotogramas genera un solo reflejo inerte, recortado y de 160 ms, con el acento y tema existentes. No transforma el control ni cambia su fondo, foco, tamaño, semántica, acción o zona pulsable; no sintetiza clics. Presupuesto compartido de cinco movimientos; exclusión durante resorte de selección, diálogos, repaso, escritura y actualización ocupada. Cancelación por arrastre, segundo dedo, salida, cancelación, scroll, resize, foco ajeno, cambios de tema/acento/estilo/accesibilidad y ocultación. Pruebas numéricas y reales en ambos cursos y Chromium/WebKit, con WebGL desactivado: geometría, rótulo, opacidad, inercia, duración, cero clics sintéticos, cancelaciones, movimiento reducido, exclusión durante resorte y datos/votos intactos. Nueva distribución inmutable `glass-713fd8123cb6f826` idéntica en ambas ediciones, cachés v42 independientes; se mantienen todos los paquetes históricos. No se toca la lógica docente, el backend ni el motor MIT. Pendiente CI completa, revisión visual e iPad físico.
