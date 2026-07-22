# Seguridad de los datos de Palabra

**Última actualización: 22 de julio de 2026**

Este documento describe las medidas de seguridad aplicadas en Palabra y sirve de apoyo para completar la información de privacidad y seguridad de App Store Connect y Google Play Console. Debe revisarse antes de cada publicación si cambian los servicios, SDK o permisos de la aplicación.

## Alcance

Palabra permite crear una cuenta, participar en retos diarios, guardar el progreso, crear o unirse a grupos privados y consultar clasificaciones y estadísticas. Los activos que se protegen son las credenciales de cuenta, sesiones, perfil, partidas, grupos, códigos de invitación, notificaciones internas y preferencias de la persona usuaria.

## Controles implementados

| Área | Medida aplicada |
| --- | --- |
| Transporte | Las comunicaciones con los servicios de Supabase y la validación de palabras se realizan mediante HTTPS. |
| Identidad | El acceso requiere identificador de usuario y contraseña. La sesión se gestiona con credenciales temporales de Supabase. |
| Contraseñas | La contraseña se envía únicamente para el registro o inicio de sesión y no se almacena ni se muestra en texto legible por la aplicación. |
| Autorización | La base de datos aplica Row Level Security (RLS). Las políticas restringen el acceso a los datos propios y a la información necesaria de los grupos en los que se participa. |
| Operaciones sensibles | La eliminación de cuenta se ejecuta en una función de servidor que comprueba la sesión autenticada. La creación, modificación y pertenencia de grupos están limitadas por la identidad de la sesión y las políticas de base de datos. |
| Secretos | Las claves de servicio de Supabase y la clave de RAE API se conservan como secretos del entorno de servidor. No se incluyen en el binario de la aplicación. |
| Antifraude | Los intentos de registro e inicio de sesión se limitan por procedencia mediante un identificador hash para reducir ataques de fuerza bruta. |
| Minimización | No se solicitan permisos de ubicación, contactos, cámara, micrófono, fotos, SMS, llamadas, salud ni publicidad. |
| Eliminación | La opción **Borrar cuenta** elimina la cuenta y los datos asociados. También existe un canal externo de solicitud indicado en la política de privacidad. |

## Datos locales

La aplicación guarda en el dispositivo la sesión, el progreso local y la preferencia de tema mediante almacenamiento de la plataforma. Estos datos permiten conservar la experiencia entre aperturas. La sesión se invalida al cerrar sesión; los datos locales se pueden eliminar desde los ajustes del sistema operativo o desinstalando la aplicación.

Las personas usuarias deben proteger su dispositivo con las medidas de bloqueo que ofrece el sistema operativo. La aplicación no debe almacenar contraseñas, claves de servicio ni claves de APIs de terceros en almacenamiento local.

## Arquitectura de acceso

1. La aplicación móvil se autentica con Supabase mediante una función de servidor.
2. Supabase emite y renueva la sesión de la cuenta.
3. Las consultas a perfiles, partidas, grupos y notificaciones se ejecutan con esa sesión.
4. Las políticas RLS limitan las filas disponibles según la identidad autenticada.
5. Las acciones administrativas y los secretos se ejecutan exclusivamente en funciones de servidor.

## Gestión de incidencias

Ante una sospecha de acceso no autorizado, exposición de secreto o pérdida de datos, se debe:

1. Revocar o rotar de inmediato las claves afectadas en Supabase y en cualquier proveedor tercero.
2. Revisar los registros de autenticación, funciones y base de datos para delimitar el alcance.
3. Corregir el control técnico afectado y probarlo antes de publicar una actualización.
4. Informar a las personas y autoridades que corresponda cuando la incidencia implique datos personales y exista obligación legal de notificar.
5. Documentar el incidente, la causa, las medidas aplicadas y las acciones preventivas.

## Revisión antes de publicar

- Verificar que los secretos del servidor no estén en el repositorio, en `app.json` ni en variables `EXPO_PUBLIC_*`.
- Confirmar que las funciones de Supabase usan la autenticación y las políticas RLS previstas.
- Revisar que el permiso declarado en iOS y Android coincide con los permisos realmente solicitados. Actualmente Palabra no requiere permisos sensibles.
- Confirmar que el enlace público de la política de privacidad funciona, no exige iniciar sesión y muestra el nombre de Palabra y del desarrollador de la ficha de tienda.
- Confirmar que el borrado de cuenta funciona desde la aplicación y que la URL externa de eliminación de cuenta es accesible sin reinstalar la aplicación.
- Revisar y actualizar la sección **Data Safety** de Google Play y las respuestas de **App Privacy** de Apple para cada versión publicada, incluidos los SDK y proveedores utilizados.

## Declaración orientativa para tiendas

La declaración final debe completarse en las consolas de Apple y Google a partir de la versión exacta que se distribuya. Con la implementación actual, los datos a revisar como recopilados son:

- Identificadores personales: identificador de usuario y correo electrónico, para la funcionalidad de cuenta.
- Información de autenticación: contraseña, tratada por el servicio de autenticación para crear o iniciar sesión.
- Actividad en la aplicación: intentos, resultados, tiempos y estadísticas, para guardar el progreso y mostrar clasificaciones de grupo.
- Contenido generado por la persona usuaria: nombres de grupo y palabras introducidas, para las funciones de juego y grupo.
- Preferencias: configuración de notificaciones internas y tema, para personalizar el servicio.

No debe declararse que los datos se usan para publicidad, elaboración de perfiles publicitarios o venta de datos salvo que la aplicación cambie y ello sea cierto. La declaración de cifrado en tránsito y de eliminación de cuenta debe comprobarse contra la configuración y los proveedores de la compilación que se vaya a subir.

Referencias: [Google Play Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en), [Google Play User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en) y [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).
