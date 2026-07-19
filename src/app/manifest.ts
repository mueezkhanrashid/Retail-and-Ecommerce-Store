import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OmniRetail — Online Shopping in Pakistan",
    short_name: "OmniRetail",
    description: "Shop the latest tech, fashion, home & more with fast nationwide delivery, cash on delivery and easy returns.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#020617",
    theme_color: "#10B981",
    categories: ["shopping", "business"],
    lang: "en",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Shop", url: "/shop", description: "Browse all products" },
      { name: "Track Order", url: "/track", description: "Track your order" },
      { name: "My Account", url: "/account", description: "View orders & profile" },
    ],
  };
}
