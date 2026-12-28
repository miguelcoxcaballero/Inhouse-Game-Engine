// Adaptador de la única importación que el SDK web hace al cargador de Vite.
// El propio navegador gestiona las dependencias de cada módulo local.
export const t = cargar => cargar();
