# app_cuestionario

Web para hacer encuestas en persona sobre InfanciaEc. Cada encuestador abre la web en su teléfono con un código QR, la instala si quiere y entrevista a una persona tras otra, con o sin internet.

**Estado: etapa 4 (lista para publicar en Render, todavía sin publicar).** Usar solo datos ficticios.

## Abrir en la computadora

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

- Encuestas: http://localhost:5180
- Resultados: http://localhost:5180/resultados

Las encuestas no piden contraseña. La de resultados es `RESULTS_PASSWORD`, en el archivo `.env`; la de ejemplo sirve solo para pruebas locales.

La base de datos local se guarda en `.data/`. Para empezar de cero, detenga el servidor y borre esa carpeta.

## Cómo funciona

1. El encuestador escanea el QR, con internet la primera vez. La web abre directo en «Nueva encuesta».
2. Lee el aviso y pregunta «¿Está de acuerdo con realizar la encuesta?». La respuesta, sí o no, se guarda en ese momento. Si es no, termina ahí y no se guarda ningún otro dato.
3. Si es sí, confirma dos condiciones: mayor de 18 años y a cargo de una niña o un niño de 0 a 6 años.
4. Cada registro recibe un código, por ejemplo `ENC-20261229143005-7K3F`: año, mes, día, hora, minuto y segundo del teléfono, y 4 caracteres al azar. No se piden nombre ni cédula.
5. Cada respuesta se guarda en el teléfono. Se puede pausar y continuar después desde «Encuestas de este teléfono».
6. Nada se envía solo. En «Encuestas de este teléfono», el botón «Sincronizar» comprueba la conexión y envía a la base de datos las respuestas sí o no y las encuestas terminadas. Sin internet, avisa y todo sigue guardado en el teléfono.
7. Cuando el servidor confirma, las respuestas se borran del teléfono y queda solo el código.

## Resultados

- El acceso dura 12 horas. Tras 20 intentos en 15 minutos, el ingreso se bloquea hasta que pase ese tiempo.
- El Excel trae tres hojas: «Respuestas», con una fila por encuesta; «Detalle», con una fila por opción elegida, para tablas dinámicas; y «Participación», con una fila por persona consultada, haya aceptado o no.

## Probar en un teléfono

1. Conecte el teléfono y la computadora a la misma red wifi.
2. Ejecute `npm run dev:red`. La consola muestra una dirección «Network», por ejemplo `http://192.168.1.20:5180`.
3. Abra esa dirección en el teléfono, o abra `/resultados` con ella en la computadora y escanee el QR.

Por esta vía **no** se prueban el uso sin conexión ni la instalación: los navegadores los permiten solo con HTTPS o en `localhost`.

## Probar sin conexión en la computadora

1. Ejecute `npm run build` y luego `npm run preview`.
2. Abra http://localhost:5181 y espere el aviso «Lista para usar sin internet».
3. Detenga el servidor con Ctrl+C y recargue la página: debe seguir funcionando.

## Publicar en Render

La configuración está en `render.yaml`, en la raíz del repositorio: un servidor y una base PostgreSQL, los dos en Frankfurt.

1. Suba los cambios a GitHub, en la rama `main`.
2. En Render, elija **New > Blueprint** y conecte el repositorio.
3. Escriba `RESULTS_PASSWORD` cuando la pida: una contraseña nueva, de 12 caracteres o más. Render genera la clave de sesiones y conecta la base.
4. Pulse **Deploy Blueprint**. Se ejecutan las pruebas, se compila la web y se crean las tablas. Si algo falla, no se publica.
5. Abra la dirección `https://….onrender.com`. En `/resultados` está el QR para los encuestadores.

Después, cada cambio de esta carpeta que llegue a `main` se publica solo. Los datos locales no se copian a Render.

El plan gratis sirve solo para probar:

- El servidor se duerme tras 15 minutos sin uso y tarda cerca de un minuto en despertar.
- La base vence a los 30 días y no tiene copias de seguridad. Descargue el Excel antes, o pase a un plan de pago.

## iPhone

La aplicación instalada y Safari no comparten lo guardado: hay que instalarla antes de hacer encuestas. Safari puede borrar los datos de páginas que no se usan en 7 días.

## Estructura

| Carpeta | Contenido |
|---|---|
| `shared/` | Preguntas, saltos, códigos y validación. Los usan la web y el servidor |
| `web/` | Pantallas en React y guardado en el teléfono (IndexedDB) |
| `server/` | API en Node con Fastify. En local usa PostgreSQL embebido (PGlite); publicada, usa PostgreSQL de Render |

Para cambiar una pregunta, edite `shared/questionnaire.ts` y ejecute `npm test`. No cambie los identificadores (`id`) una vez que haya respuestas reales.

## Diferencias con el formulario v03

- F3 se divide en dos pantallas: región (F3a) y zona (F3b).
- Las preguntas generales 1 a 10 se identifican como G1 a G10.
- Quien no tiene teléfono no ve la G2, sobre los problemas con el teléfono.
- «Qué decide en el diseño de la app» no se muestra.

## Límites de esta etapa

- Los encuestadores no se identifican, y cualquiera que tenga la dirección puede enviar encuestas. Es aceptable solo para la prueba con datos ficticios.
- Falta la primera publicación en Render.
- La instalación y el uso sin conexión están sin probar en teléfonos reales: falta una dirección con HTTPS.
- El aviso que se lee a la persona es provisional: falta la aprobación de FIAP.
