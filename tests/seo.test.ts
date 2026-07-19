import { test } from "node:test";
import assert from "node:assert/strict";
import { jsonLd, organizationLd, websiteLd, breadcrumbLd, productLd } from "../src/lib/seo";

test("jsonLd escapes '<' to prevent script-context breakout (XSS-safe)", () => {
  const out = jsonLd({ name: "</script><script>alert(1)" });
  assert.ok(!out.includes("</script>"));
  assert.ok(out.includes("\\u003c"));
});

test("organizationLd + websiteLd have required schema.org fields", () => {
  const org = organizationLd() as any;
  assert.equal(org["@type"], "OnlineStore");
  assert.ok(org.name && org.url);
  const site = websiteLd() as any;
  assert.equal(site["@type"], "WebSite");
  assert.ok(site.potentialAction?.target); // sitelinks search box
});

test("breadcrumbLd numbers positions in order", () => {
  const bc = breadcrumbLd([{ name: "Home", url: "/" }, { name: "Shop", url: "/shop" }]) as any;
  assert.equal(bc.itemListElement[0].position, 1);
  assert.equal(bc.itemListElement[1].position, 2);
  assert.equal(bc.itemListElement[1].name, "Shop");
});

test("productLd includes offer + aggregateRating when reviews exist", () => {
  const ld = productLd({
    name: "Test", slug: "test", priceRs: 1000, inStock: true, rating: 4.5, reviewCount: 12,
  }) as any;
  assert.equal(ld["@type"], "Product");
  assert.equal(ld.offers.price, 1000);
  assert.equal(ld.offers.availability, "https://schema.org/InStock");
  assert.equal(ld.aggregateRating.reviewCount, 12);
});

test("productLd omits aggregateRating when no reviews, marks OutOfStock", () => {
  const ld = productLd({ name: "X", slug: "x", priceRs: 50, inStock: false, reviewCount: 0 }) as any;
  assert.equal(ld.aggregateRating, undefined);
  assert.equal(ld.offers.availability, "https://schema.org/OutOfStock");
});
