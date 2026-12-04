// RFC-026: URL base de la API en producción (sin barra final).
// "https://BACKEND-URL" es un marcador: se reemplaza por la URL pública del backend (Railway) antes de compilar.
export const environment = {
  apiUrl: 'https://BACKEND-URL',
};
