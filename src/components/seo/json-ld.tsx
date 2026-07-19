import { jsonLd } from "@/lib/seo";

/** Injects a JSON-LD structured-data <script>. Server-rendered so crawlers see it. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: jsonLd(data) }}
    />
  );
}
