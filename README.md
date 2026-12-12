# MERCOMAT · Novedades de depósito

Aplicación web para gestionar las novedades de depósito como tickets:
**Adm. de depósitos** carga la novedad con la foto firmada → **Control de Stock** la revisa y la
finaliza **aprobada** (N° de ajuste + imagen del ajuste firmada y sellada) o **rechazada** (con motivo).

- Frontend: HTML + JavaScript (Vite).
- Base de datos, usuarios e imágenes: **Supabase**.
- Publicación: **Vercel** (incluye una función serverless para administrar usuarios).

Las reglas del circuito (quién puede cargar, aprobar, rechazar, eliminar, en qué etapa) se validan
**en la base de datos** mediante funciones y políticas RLS: no se pueden saltear desde el navegador.

---

## Estructura

```
index.html                 Interfaz (HTML + estilos)
src/main.js                Lógica de la app
public/logo.png            Logo
api/admin-usuarios.js      Función de Vercel: crear usuarios, blanquear contraseñas, roles, activar/desactivar
supabase/schema.sql        Tablas, seguridad (RLS), funciones del circuito, almacenamiento de imágenes
supabase/seed.sql          Migración de las 19 novedades de la app anterior
scripts/crear-admin.mjs    Crea el primer Administrador general
.env.example               Variables de entorno
```

---

## Puesta en marcha (una sola vez)

### 1. Crear el proyecto en Supabase
1. Entrá a <https://supabase.com>, creá un proyecto (región: São Paulo).
2. **SQL Editor → New query**: pegá todo `supabase/schema.sql` y tocá **Run**.
3. Nueva query: pegá `supabase/seed.sql` y **Run** (carga las novedades actuales).
4. **Authentication → Sign In / Providers → Email**:
   - Desactivá **Allow new users to sign up** (solo el administrador crea usuarios).
   - Desactivá **Confirm email** (no se envían correos).
5. **Project Settings → API**: copiá **Project URL**, **anon public key** y **service_role key**.

### 2. Configurar y crear el primer administrador (en tu computadora)
Requiere Node.js 18 o superior.
```bash
npm install
cp .env.example .env        # completá las tres claves de Supabase
npm run crear-admin -- eduardo "Eduardo Morales" UnaClaveSegura2026
```

### 3. Publicar en Vercel
1. Subí esta carpeta a un repositorio de GitHub (el archivo `.env` NO se sube: está en `.gitignore`).
2. En <https://vercel.com> → **Add New → Project** → importá el repositorio. Vercel detecta Vite.
3. En **Settings → Environment Variables** cargá:

| Variable | Valor | Uso |
|---|---|---|
| `VITE_SUPABASE_URL` | Project URL | navegador |
| `VITE_SUPABASE_ANON_KEY` | anon public key | navegador |
| `VITE_EMAIL_DOMAIN` | `usuarios.mercomat.app` | navegador y servidor |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key | **solo servidor** |

4. **Deploy**. La app queda en `https://<tu-proyecto>.vercel.app` (podés asignar un dominio propio).

### 4. Probar localmente (opcional)
```bash
npm run dev          # http://localhost:5173 (la creación de usuarios necesita `vercel dev`)
```

---

## Uso diario

**Administrador general** (pestaña *Configuración y roles*):
- *Crear usuario*: usuario + nombre + rol → la app muestra un **código provisorio** (una sola vez).
- Al primer ingreso, el empleado debe **crear su contraseña** (8+ caracteres, letras y números).
- *Blanquear contraseña*: genera un código provisorio nuevo.
- *Dar de baja / Reactivar*: bloquea o devuelve el ingreso (no se borra: sus novedades y la trazabilidad se conservan).
- Cambiar roles, editar listas (depósitos, tipos, orígenes, motivos de rechazo).
- Eliminar novedades (individual o masivo) con motivo: queda copia en la tabla `bajas`.

**Roles**

| Rol | Puede |
|---|---|
| Administrador general (`ALL`) | Todo |
| Adm. de depósitos (`ADM`) | Cargar novedades (foto firmada obligatoria), editar/anular las suyas mientras estén pendientes |
| Control de Stock (`STK`) | Abrir (pasa a "En revisión"), aprobar con N° de ajuste e imagen, rechazar con motivo |
| Encargado (`ENC`) | Consultar |
| Auditoría (`AUD`) | Consultar y registrar revisión de tickets finalizados |

**Sesión**: se cierra sola tras 60 minutos sin uso; botón *Cerrar sesión* arriba a la derecha.
Supabase limita los intentos de ingreso fallidos repetidos.

---

## Acceso del desarrollador (cuenta protegida)

La cuenta del desarrollador es un **Administrador general protegido**:
- Nadie (ni otro administrador) puede darla de baja, quitarle el rol, blanquearle la contraseña ni borrarla.
  Lo impide la base de datos (trigger `perfiles_proteger`) y la API.
- Solo su dueño cambia su contraseña (botón **Mi contraseña**, pide la actual).
- La protección solo se quita a mano en el SQL Editor (`update perfiles set protegido=false where usuario='…'`).

**Instalar la protección en una base existente (una vez):** SQL Editor → ejecutar `supabase/migracion-01-cuenta-protegida.sql`.

**Crear o recuperar la cuenta** (si perdiste la contraseña o quedó inactiva/sin rol). Dos caminos, ambos re-ejecutables:

1. Desde la PC (Node + `.env` con la service_role key):
   ```bash
   npm run crear-admin -- <usuario> "<Nombre>" <NuevaClave2026>
   ```
   Si el usuario existe, le pone esa contraseña, lo desbloquea y lo deja como admin protegido; si no existe, lo crea.
2. Solo con el navegador: SQL Editor → abrir `supabase/recuperar-acceso.sql`, completar usuario, nombre,
   contraseña y dominio (igual a `VITE_EMAIL_DOMAIN`) → **Run**.

> Importante: el usuario se convierte internamente en `usuario@VITE_EMAIL_DOMAIN`. Si cambiás ese dominio en
> Vercel, los usuarios existentes dejan de coincidir. No lo cambies sin migrar los correos en Auth.

## Seguridad
- La `service_role key` solo vive en Vercel (variable sin prefijo `VITE_`) y en tu `.env` local. Nunca la compartas.
- Las tablas no admiten escritura directa: todo cambio pasa por funciones que validan rol y etapa.
- Las imágenes están en un bucket **privado**; se muestran con enlaces temporales de 1 hora.
- Solo el Administrador general puede borrar imágenes y novedades.

## Notas de la migración
- Se migran 19 novedades (13 aprobadas, 4 en revisión, 2 pendientes) marcadas como "Registro migrado".
- La imagen del ajuste de la novedad **268** quedó en la app anterior: si se necesita, descargala de allí
  y adjuntala como evidencia.
- Los usuarios se vuelven a crear en la app nueva (las contraseñas no se migran).
