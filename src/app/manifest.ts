import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "RecoverIQ | Recovery intelligence",
    short_name: "RecoverIQ",
    description: "Debt recovery and collection intelligence for banks and NBFCs.",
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
