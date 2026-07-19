/* Generates clean on-white SVG product placeholders for demo products that
   don't have a real photo, so the storefront looks consistent & loads instantly. */
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "..", "public", "products");
fs.mkdirSync(dir, { recursive: true });

// Simple, recognizable line-icon paths (in a 0..100 viewbox area) per product.
const ICONS = {
  "samsung-tv": `<rect x="14" y="20" width="72" height="46" rx="4" fill="#eef1ff" stroke="#3c50e0" stroke-width="2"/><rect x="20" y="26" width="60" height="34" rx="2" fill="#c7d0f7"/><rect x="40" y="70" width="20" height="4" rx="2" fill="#3c50e0"/><rect x="30" y="76" width="40" height="4" rx="2" fill="#9aa8ee"/>`,
  "nike-air-max": `<path d="M16 60 q6 -18 26 -18 q10 0 18 8 l22 6 q6 2 6 8 v4 H16 z" fill="#dbe3fb" stroke="#3c50e0" stroke-width="2"/><path d="M40 44 l14 12" stroke="#3c50e0" stroke-width="2"/>`,
  "adidas-ultraboost": `<path d="M16 60 q6 -18 26 -18 q10 0 18 8 l22 6 q6 2 6 8 v4 H16 z" fill="#e2e6ee" stroke="#1c274c" stroke-width="2"/><path d="M38 46 l16 10 M46 44 l14 12" stroke="#1c274c" stroke-width="2"/>`,
  "mens-shirt": `<path d="M35 24 l15 -6 l15 6 l10 8 l-8 10 l-4 -3 v28 H37 V39 l-4 3 l-8 -10 z" fill="#dbe7fb" stroke="#3c50e0" stroke-width="2"/><path d="M43 22 q7 8 14 0" fill="none" stroke="#3c50e0" stroke-width="2"/>`,
  "womens-dress": `<path d="M40 22 h20 l-3 10 l9 34 q-16 8 -32 0 l9 -34 z" fill="#fbe0ec" stroke="#e0559a" stroke-width="2"/><path d="M40 22 l-4 8 M60 22 l4 8" stroke="#e0559a" stroke-width="2"/>`,
  "running-shorts": `<path d="M30 30 h40 v14 l-6 26 H52 l-2 -22 -2 22 H36 l-6 -26 z" fill="#dbe7fb" stroke="#3c50e0" stroke-width="2"/>`,
  "ceramic-vase": `<path d="M40 24 h20 v6 q10 8 6 22 q-4 16 -16 16 q-12 0 -16 -16 q-4 -14 6 -22 z" fill="#eafaf1" stroke="#22ad5c" stroke-width="2"/>`,
  "stainless-steel-pan": `<circle cx="46" cy="50" r="22" fill="#eef1f5" stroke="#64748b" stroke-width="2"/><circle cx="46" cy="50" r="14" fill="#dbe0ea"/><rect x="66" y="47" width="20" height="6" rx="3" fill="#1c274c"/>`,
  "organic-green-tea": `<rect x="34" y="26" width="32" height="44" rx="5" fill="#eafaf1" stroke="#22ad5c" stroke-width="2"/><path d="M50 34 q10 4 4 14 q-8 -2 -4 -14z" fill="#22ad5c"/>`,
  "mixed-nuts": `<circle cx="50" cy="52" r="24" fill="#fbf1e0" stroke="#c2892b" stroke-width="2"/><circle cx="42" cy="48" r="6" fill="#e0b25a"/><circle cx="56" cy="45" r="5" fill="#c2892b"/><circle cx="52" cy="60" r="6" fill="#e0b25a"/><circle cx="40" cy="60" r="4" fill="#c2892b"/>`,
  default: `<rect x="28" y="28" width="44" height="44" rx="8" fill="#eef1ff" stroke="#3c50e0" stroke-width="2"/>`,
};

function svg(key, label) {
  const icon = ICONS[key] || ICONS.default;
  // Transparent background so the art sits directly on any colored panel/card.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
  <g transform="translate(150 160) scale(3)">${icon}</g>
</svg>`;
}

const items = [
  ["samsung-tv", 'Samsung 55" 4K TV'],
  ["nike-air-max", "Nike Air Max 270"],
  ["adidas-ultraboost", "Adidas Ultraboost"],
  ["mens-shirt", "Men's Cotton Shirt"],
  ["womens-dress", "Women's Summer Dress"],
  ["running-shorts", "Running Shorts"],
  ["ceramic-vase", "Ceramic Vase"],
  ["stainless-steel-pan", "Stainless Steel Pan"],
  ["organic-green-tea", "Organic Green Tea"],
  ["mixed-nuts", "Mixed Nuts 500g"],
];
for (const [key, label] of items) {
  fs.writeFileSync(path.join(dir, key + ".svg"), svg(key, label));
}
console.log("wrote", items.length, "placeholder svgs");
