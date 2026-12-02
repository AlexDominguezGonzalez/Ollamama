import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  turbopack: {
    ignoreIssue: [
      // boopface reintenta descargar las skins con un import() dinámico que
      // Turbopack no puede resolver; solo se usa si falla la primera descarga
      {
        path: "**/node_modules/boopface/src/boopface-skins.js",
        title: /Module not found/,
      },
    ],
  },
}

export default nextConfig
