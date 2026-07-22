# Palabra — aplicación móvil

Aplicación nativa para iOS y Android, migrada desde el prototipo web original. Está construida con Expo SDK 54, React Native, TypeScript y Expo Router, y puede abrirse con la versión actual de Expo Go en un dispositivo físico.

## Qué incluye

- reto diario de cinco letras y seis intentos;
- toca cualquier celda para abrir el teclado nativo del dispositivo e introducir la palabra;
- al seleccionar una celda se resalta en verde y la siguiente letra reemplaza esa posición;
- al enviar una palabra, sus cinco resultados se revelan con un giro secuencial de izquierda a derecha;
- teclado táctil, cronómetro, resultado compartible y respuesta háptica;
- grupo privado, invitaciones, ranking diario/semanal/histórico y estadísticas;
- progreso persistente en el dispositivo mediante Async Storage;
- navegación nativa en ambas plataformas;
- Liquid Glass nativo en iOS 26 mediante la versión de `expo-glass-effect` incluida en Expo Go SDK 54, con degradación segura en iOS anteriores;
- superficies y elevación adaptadas a Material en Android.

## Ejecutar

Requiere Node.js 20.19.4 o posterior para Expo SDK 54.

```powershell
npm install
npm start -- --clear
```

Después:

- pulsa `a` para abrir Android;
- conecta el móvil y el ordenador a la misma red Wi-Fi;
- escanea el QR con Expo Go para probar en el dispositivo;
- en macOS, pulsa `i` para abrir el simulador de iOS.

También puedes usar `npm run android`, `npm run ios` o `npm run web`.

Si Expo Go no encuentra el servidor en la red local, prueba el túnel:

```powershell
npx expo start --tunnel --clear
```

## Validación

```powershell
npm run typecheck
```

## Estructura

```text
src/
  app/          rutas y pestañas nativas
  components/   superficies Liquid Glass y componentes compartidos
  context/      estado, persistencia y acciones del juego
  data/         palabras, miembros demo y reglas
  screens/      Hoy, Grupo, Ranking y Estadísticas
```

Los archivos web originales (`index.html`, `styles.css`, `app.js` y `server.mjs`) se conservan únicamente como referencia del prototipo. La aplicación móvil arranca desde `expo-router/entry` y no depende de ellos.

## Compilaciones de tienda

El proyecto usa generación nativa continua, por lo que no versiona carpetas `ios/` ni `android/`. Para generar binarios se puede configurar EAS Build o ejecutar `npx expo prebuild` en un entorno con las herramientas nativas correspondientes.
