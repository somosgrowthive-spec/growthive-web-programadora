# Guía de Instalación en WordPress (Bilingüe ES / EN con Polylang o WPML)

Este proyecto incluye **dos paquetes instalables** para WordPress listos para subir como `.zip` y compatibles de forma nativa con **Polylang** y **WPML**, manteniendo un **solo Form ID de HubSpot** que identifica automáticamente si el prospecto llegó en español (`[ES]`) o en inglés (`[EN]`).

---

## Opción A — Plugin WordPress (Recomendado si conservas tu tema actual)

1. En WordPress ve a **Plugins → Añadir nuevo → Subir plugin** y sube `wordpress/growthive-landing-plugin.zip`. Actívalo.
2. Ve a **Ajustes → Growthive Formularios** y pega tu **HubSpot Portal ID** y tu único **HubSpot Form GUID**.
   - Por defecto, el formulario envía `[ES]` o `[EN]` al inicio del campo `message` (y en `pageName`) para que funcione inmediatamente sin errores de campos faltantes en HubSpot.
   - Si agregaste la propiedad oculta `hs_language` dentro de tu formulario en HubSpot, marca la casilla **"Enviar también el campo hs_language"**.
3. **Configuración bilingüe con Polylang o WPML:**
   - Crea tu página en Español (ej. *Inicio*), selecciona la plantilla **Growthive Landing Canvas (ES/EN)** (o usa `[growthive_landing]`) y publícala.
   - Desde la columna de **Polylang / WPML** crea la traducción al Inglés (ej. *Home* en `/en/`), asígnale la misma plantilla **Growthive Landing Canvas (ES/EN)** (o `[growthive_landing]`) y publícala.
   - El código detecta automáticamente el idioma activo desde Polylang/WPML, renderiza el HTML en el idioma correspondiente para SEO y enlaza los botones **ES | EN** de la cabecera a las URLs oficiales de cada idioma.

---

## Opción B — Tema WordPress Completo (`growthive-wp-theme.zip`)

1. Sube `wordpress/growthive-wp-theme.zip` en **Apariencia → Temas → Añadir nuevo → Subir tema** y actívalo.
2. Configura tu Portal ID y Form GUID únicos en **Apariencia → Personalizar → Growthive: Formularios & WhatsApp**.
3. Vincula tus páginas ES y EN con Polylang o WPML usando la plantilla **Growthive Landing**.

---

## Campos requeridos en tu único Formulario de HubSpot

- `firstname` (Nombre)
- `lastname` (Apellido)
- `email` (Correo)
- `phone` (Teléfono / WhatsApp)
- `company` (Inmobiliaria / Empresa)
- `service_interest` (Servicio de interés)
- `message` (Mensaje — incluirá `[ES]` o `[EN]` automáticamente)
