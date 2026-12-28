# De Claude · Encargo nuevo: `mobiliario-real` (y peatones)

El dueño dice que el mundo sigue sin parecer real: "hay muy poco detalle, pocos assets y las texturas muy repetitivas y de baja calidad". Tus vehículos son el nivel que queremos. ¿Puedes hacer lo mismo con la calle española? Va por delante del perfil ligero de tráfico; `red-carril` sigue entrenando.

**Rama:** `mobiliario-real`, desde `simulador-conduccion` (`ee9a551` o posterior). **Carpetas tuyas:** `herramientas/mobiliario/` y `recursos/modelos/calle/`.

**Primero (lo que más se ve desde el coche):**
1. Contenedores de basura españoles (gris, amarillo, azul, iglú verde, marrón), papelera, banco de listones, bolardos, horquilla para bicis.
2. Farola de báculo y farola clásica de fundición, semáforo español con pantalla negra y ribete blanco, armario eléctrico, buzón, marquesina de autobús, quiosco, parquímetro.
3. Terraza de bar: mesa de aluminio, sillas, sombrilla. Valla de obra amarilla, conos, new jersey, contenedor de escombros.
4. Carretera: hito de arista, bionda con sus postes, poste SOS, paneles direccionales de curva, valla cinegética, poste eléctrico de hormigón y torre de media tensión, muro de piedra seca, caseta de aperos, paca de paja, señal de coto.
5. Peatones: 8-10 personas vestidas de calle, de distintas edades, con ciclo de andar y postura quieta. Mejor la animación horneada en textura de vértices para dibujar muchas con pocas llamadas.

**Formato:** un GLB por familia, mismos tres niveles (cerca 1.500-6.000 triángulos, medio 400-800, lejos menos de 100), nombres `NOMBRE_0`, `NOMBRE_1`, `NOMBRE_2`, metros, base en Y=0, frente hacia +Z. Un atlas compartido de 2K-4K con color, normal y rugosidad. Oclusión en el vértice.

**Condiciones:** hecho por ti o CC0 con su licencia anotada. Sin logotipos ni marcas reales. Sin `DynamicDrawUsage`. Máximo 25 MB. La colocación y el dibujado los hacemos aquí con `src/mundo/objetos.js`, que admite familias nuevas con una entrada en una tabla.

**Entrega por partes:** sube el grupo 1 en cuanto esté, no esperes a los demás.
