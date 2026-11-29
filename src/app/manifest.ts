import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RecoverIQ — Recovery Intelligence",
    short_name: "RecoverIQ",
    description: "AI-powered debt collection and recovery intelligence for banks and NBFCs.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f3f3f3",
    theme_color: "#b9ff66",
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
