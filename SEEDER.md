# Database Seeder

Este proyecto incluye un seeder que crea usuarios de prueba en la base de datos.

## Usuarios Predefinidos

### Veterinario
- **Email**: `veterinarian@vetgoconnect.com`
- **Nombre**: Dr. María González
- **Contraseña**: `SecurePassword123`
- **Número de Licencia**: `VET-2024-001`

### Tutor (Propietario de Mascotas)
- **Email**: `tutor@vetgoconnect.com`
- **Nombre**: Juan Pérez
- **Contraseña**: `SecurePassword123`

## Cómo Usar

### Prerequisitos
1. Asegúrate de que PostgreSQL está corriendo
2. La base de datos `vetgoconnect` debe estar creada
3. Las migraciones deben estar aplicadas:
   ```bash
   deno task db:migrate
   ```

### Ejecutar el Seeder

Opción 1 - Usando el script de Deno:
```bash
deno task db:seed
```

Opción 2 - Directamente:
```bash
deno run --allow-all src/db/seed.ts
```

## Características

- ✅ Verifica si los usuarios ya existen antes de crearlos (idempotente)
- ✅ Usa `bcrypt` para hashear las contraseñas de forma segura
- ✅ Mensajes informativos sobre el progreso
- ✅ Manejo de errores integrado

## Modificar los Datos de Prueba

Edita `src/db/seed.ts` y modifica las constantes `VETERINARIAN` y `TUTOR` con los datos deseados:

```typescript
const VETERINARIAN = {
  email: "tu-email@ejemplo.com",
  fullName: "Tu Nombre",
  password: "TuContraseña",
  licenseNumber: "TU-LICENCIA",
};

const TUTOR = {
  email: "otro-email@ejemplo.com",
  fullName: "Otro Nombre",
  password: "OtraContraseña",
};
```

Luego ejecuta nuevamente el seeder.

## Notas

- Las contraseñas son **solo para desarrollo**. Cambiar valores sensibles antes de producción.
- El seeder es **idempotente**: ejecutarlo múltiples veces es seguro, no creará duplicados.
- Para agregar más datos, considera crear un seeder adicional o extender este archivo.
