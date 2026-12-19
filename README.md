# Paquete de Entrega para Desarrollo — Rediseño Web Growthive

> **Nota:** pagina web

Este paquete contiene todo el código fuente, los activos visuales optimizados y los instalables listos para montar en **WordPress** (compatible con **Polylang** y **WPML**), con formularios conectados directamente a **HubSpot CRM**.

---

## 1. Contenido del paquete

- **`wordpress/growthive-landing-plugin.zip`** *(Recomendado)*  
  Plugin instalable en WordPress. Permite montar la nueva página sin reemplazar el tema actual del sitio (para conservar otras URLs existentes como `/about/`, `/insurance/`, etc.). Incluye:
  - Plantilla de página completa: **`Growthive Landing Canvas (ES/EN)`**
  - Shortcode alternativo: **`[growthive_landing]`** (acepta opcional `[growthive_landing lang="en"]`)
  - Panel en admin: **Ajustes → Growthive Formularios**
  - Integración automática con **Polylang** y **WPML**

- **`wordpress/growthive-wp-theme.zip`** *(Alternativa)*  
  Tema WordPress completo (`front-page.php`, `page-growthive.php`, `functions.php`, `style.css`), configurable en **Apariencia → Personalizar → Growthive: Formularios & WhatsApp**.

- **`wordpress/WORDPRESS-INSTALACION.md`**  
  Guía paso a paso para instalación y configuración en WordPress.

- **`web-estatica/`**  
  Código fuente limpio sin dependencias (`index.html`, `styles.css`, `app.js`, `assets/`):
  - `assets/i18n.json` — Diccionario centralizado **ES / EN** usado tanto por PHP (renderizado SSR en WordPress) como por JavaScript.
  - `assets/growthive-logo-light.png` y `assets/growthive-logo-dark.png` — Logos oficiales de Growthive para cabecera clara y footer oscuro.
  - `assets/logos/` — 6 logos de clientes recortados en PNG transparente para fondo oscuro uniforme (`compramos-casas-cash.png`, `pmi-puerto-rico.png`, `easy-mortgage.png`, `mr-home.png`, `decorinsa.png`, `ig-insurance.png`).
  - `assets/*.jpg` — 4 imágenes arquitectónicas de muestra (`villa-exterior.jpg`, `penthouse-living.jpg`, `airbnb-suite.jpg`, `kitchen-pavilion.jpg`).

---

## 2. Conexión HubSpot CRM (Ya preconfigurada y verificada)

Todos los formularios de la página (formulario integrado en `#contacto-auditoria` y modal `#auditModal`) están conectados al mismo formulario único de HubSpot:

- **Portal ID:** `51637627`
- **Form GUID:** `35c3407e-1e05-441d-8841-ae46dc232630`
- **Región:** `na1`
- **Endpoint Forms API v3:**  
  `https://api.hsforms.com/submissions/v3/integration/submit/51637627/35c3407e-1e05-441d-8841-ae46dc232630`

### Propiedades de Contacto mapeadas en HubSpot
1. `firstname` (Nombre)
2. `lastname` (Apellido)
3. `email` (Correo — obligatorio en HubSpot)
4. `phone` (Teléfono / WhatsApp — incluye selector de código internacional `+1`, `+58`, `+52`, `+57`, `+34`, etc., que `app.js` concatena automáticamente antes de enviar a HubSpot)
5. `company` (Inmobiliaria / Empresa)
6. `service_interest` (Propiedad de texto de una sola línea)
7. `message` (Mensaje — `app.js` antepone automáticamente `[ES]` o `[EN]` según el idioma activo del visitante)

### Reglas importantes sobre formularios y CRM
- **White-label en UI:** No exponer públicamente en textos, badges ni mensajes de confirmación que el formulario usa HubSpot (Growthive trabaja con múltiples CRMs para sus clientes; HubSpot es el CRM interno que recibe los leads de este sitio).
- **Dos modos disponibles en WordPress:**
  - `Forms API v3` *(por defecto)*: mantiene exactamente el diseño Growthive y envía por `fetch` JSON (`submittedAt`, `fields`, `context`).
  - `Embed nativo`: carga `//js.hsforms.net/forms/embed/v2.js` (`hbspt.forms.create`).
- **Propiedad `hs_language`:** Desactivada por defecto para evitar errores `FIELD_NOT_IN_FORM` si el campo no está en el formulario de HubSpot. Si desean usarla en HubSpot, añadir la propiedad oculta `hs_language` al formulario allá y activar el checkbox en **Ajustes → Growthive Formularios**.

---

## 3. Montaje Bilingüe en WordPress (Polylang / WPML)

1. Subir y activar `wordpress/growthive-landing-plugin.zip` en **Plugins → Añadir nuevo → Subir plugin**.
2. Crear/editar la página en **Español** (ej. portada `/`) y asignarle la plantilla **`Growthive Landing Canvas (ES/EN)`**.
3. Crear su traducción en **Inglés** desde Polylang o WPML (ej. `/en/`) y asignarle la misma plantilla **`Growthive Landing Canvas (ES/EN)`**.
4. El plugin detecta automáticamente `pll_current_language('slug')` / `wpml_current_language`, renderiza el HTML desde servidor en el idioma correcto para SEO/Google Ads y convierte los botones **`ES | EN`** de la cabecera en enlaces directos entre ambas URLs.
5. **Regla de marca:** El lema **"Impulsa. Crece. Destaca."** debajo del logo y en el footer debe mantenerse en español tanto en la versión ES como en la EN.

---

## 4. Tareas recomendadas al desplegar en producción

- **Tracking & Analytics:** Instalar en WordPress el **HubSpot Tracking Code** (para que se genere la cookie `hubspotutk`, que `app.js` ya lee y envía en `context.hutk`), además del **Meta Pixel** y etiqueta de **Google Ads / Google Tag Manager**.
- **Material audiovisual real:** Cuando estén listos los videos o fotografías autorizadas de propiedades reales, reemplazar las 4 imágenes de muestra en `assets/` (o adaptar las tarjetas de `#video-airbnb` y el modal `#videoModal` para reproducir `<video>` MP4/HLS).
- **Datos de contacto y legales configurados:**
  - Teléfono / WhatsApp: `+58 424-7271032` (`584247271032`, editable desde WordPress Admin)
  - Correo: `somosgrowthive@gmail.com` (y `hola@somosgrowthive.com` en Términos y Condiciones)
  - Términos y Condiciones bilingües (ES / EN) integrados en modal `#termsModal`, accesibles desde el footer, los formularios y la URL `#terminos` / `#terms`.
  - Redes: Instagram (`@somosgrowthive`) y Facebook configurados en el footer.
