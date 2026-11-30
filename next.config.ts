import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // El botón "N" de desarrollo tapaba el usuario al pie del menú lateral.
  devIndicators: { position: "bottom-right" },
  experimental: {
    // Con la caché en disco de Turbopack, en los primeros minutos tras "npm run dev"
    // la página se recargaba sin parar ("HMR hash mismatch"). Sin ella arranca un poco
    // más lento, pero estable.
    turbopackFileSystemCacheForDev: false,
  },
};

export default nextConfig;
