// ============================================================
// Lightweight storefront i18n: English + Urdu (اردو).
// Client-side dictionary + a t(key) lookup. Urdu enables RTL.
// Only the customer-facing storefront is translated; the admin/ERP
// portal stays in English (staff-facing, technical).
// ============================================================

export type Lang = "en" | "ur";

export interface LangDef {
  code: Lang;
  label: string;      // shown in the switcher (native script)
  englishLabel: string;
  dir: "ltr" | "rtl";
  htmlLang: string;
}

export const LANGUAGES: Record<Lang, LangDef> = {
  en: { code: "en", label: "English", englishLabel: "English", dir: "ltr", htmlLang: "en" },
  ur: { code: "ur", label: "اردو", englishLabel: "Urdu", dir: "rtl", htmlLang: "ur" },
};

export const LANG_LIST = Object.values(LANGUAGES);

// Flat key → per-language string. Keep keys grouped by area with dots.
type Dict = Record<string, { en: string; ur: string }>;

export const MESSAGES: Dict = {
  // Nav
  "nav.shop": { en: "Shop", ur: "خریداری" },
  "nav.brands": { en: "Brands", ur: "برانڈز" },
  "nav.newArrivals": { en: "New Arrivals", ur: "نئی آمد" },
  "nav.bestSellers": { en: "Best Sellers", ur: "بہترین فروخت" },
  "nav.trackOrder": { en: "Track Order", ur: "آرڈر ٹریک کریں" },
  "nav.search": { en: "Search", ur: "تلاش" },
  "nav.cart": { en: "Cart", ur: "کارٹ" },
  "nav.wishlist": { en: "Wishlist", ur: "پسندیدہ" },
  "nav.account": { en: "Account", ur: "اکاؤنٹ" },
  "nav.login": { en: "Login", ur: "لاگ اِن" },
  "nav.logout": { en: "Log out", ur: "لاگ آؤٹ" },
  "nav.myOrders": { en: "My Orders", ur: "میرے آرڈرز" },
  "nav.myReturns": { en: "My Returns", ur: "میری واپسیاں" },
  "nav.loyalty": { en: "Rewards", ur: "انعامات" },
  "nav.wallet": { en: "Wallet", ur: "والٹ" },
  "nav.referrals": { en: "Refer & Earn", ur: "دعوت دیں اور کمائیں" },
  "nav.language": { en: "Language", ur: "زبان" },

  // Product / shop
  "product.addToCart": { en: "Add to Cart", ur: "کارٹ میں شامل کریں" },
  "product.buyNow": { en: "Buy Now", ur: "ابھی خریدیں" },
  "product.viewDetails": { en: "View Details", ur: "تفصیلات دیکھیں" },
  "product.inStock": { en: "In Stock", ur: "دستیاب" },
  "product.outOfStock": { en: "Out of Stock", ur: "ختم" },
  "product.relatedTitle": { en: "You may also like", ur: "آپ کو یہ بھی پسند آ سکتا ہے" },
  "product.fbtTitle": { en: "Frequently bought together", ur: "اکثر ساتھ خریدے جاتے ہیں" },
  "product.bundleTitle": { en: "Save more with a bundle", ur: "بنڈل کے ساتھ زیادہ بچت کریں" },
  "product.bundleAddAll": { en: "Add bundle to cart", ur: "پورا بنڈل کارٹ میں شامل کریں" },
  "product.youSave": { en: "You save", ur: "آپ کی بچت" },
  "product.reviews": { en: "reviews", ur: "جائزے" },
  "product.reviewsTitle": { en: "Customer Reviews", ur: "گاہکوں کے جائزے" },
  "product.writeReview": { en: "Write a Review", ur: "جائزہ لکھیں" },
  "product.submitReview": { en: "Submit Review", ur: "جائزہ جمع کروائیں" },
  "product.verified": { en: "Verified", ur: "تصدیق شدہ" },
  "product.helpful": { en: "Helpful", ur: "مددگار" },
  "product.qaTitle": { en: "Questions & Answers", ur: "سوالات و جوابات" },
  "product.askQuestion": { en: "Ask a Question", ur: "سوال پوچھیں" },
  "product.postQuestion": { en: "Post Question", ur: "سوال بھیجیں" },
  "product.promoCode": { en: "Promo code", ur: "پرومو کوڈ" },
  "product.applyCode": { en: "Apply", ur: "لاگو کریں" },
  "stock.notifyTitle": { en: "Notify me when it's back in stock", ur: "دستیاب ہونے پر مجھے مطلع کریں" },
  "stock.notifyMe": { en: "Notify me", ur: "مطلع کریں" },
  "stock.subscribed": { en: "We'll notify you when this item is back in stock.", ur: "یہ چیز دستیاب ہونے پر ہم آپ کو مطلع کریں گے۔" },

  // Cart / checkout
  "cart.title": { en: "Your Cart", ur: "آپ کا کارٹ" },
  "cart.empty": { en: "Your cart is empty", ur: "آپ کا کارٹ خالی ہے" },
  "cart.checkout": { en: "Checkout", ur: "چیک آؤٹ" },
  "cart.subtotal": { en: "Subtotal", ur: "ذیلی رقم" },
  "cart.total": { en: "Total", ur: "کل" },
  "cart.continueShopping": { en: "Continue shopping", ur: "خریداری جاری رکھیں" },

  // Returns
  "returns.title": { en: "My Returns", ur: "میری واپسیاں" },
  "returns.request": { en: "Request a Return", ur: "واپسی کی درخواست" },
  "returns.newTitle": { en: "Request a Return / Exchange", ur: "واپسی / تبادلے کی درخواست" },
  "returns.selectOrder": { en: "Select an order", ur: "ایک آرڈر منتخب کریں" },
  "returns.selectItems": { en: "Select items to return", ur: "واپس کرنے کے لیے اشیاء منتخب کریں" },
  "returns.reason": { en: "Reason", ur: "وجہ" },
  "returns.resolution": { en: "Preferred resolution", ur: "ترجیحی حل" },
  "returns.comment": { en: "Additional details (optional)", ur: "اضافی تفصیلات (اختیاری)" },
  "returns.submit": { en: "Submit request", ur: "درخواست جمع کروائیں" },
  "returns.none": { en: "No return requests yet", ur: "ابھی تک کوئی واپسی نہیں" },
  "returns.noEligible": { en: "No orders are eligible for return right now.", ur: "اس وقت کوئی آرڈر واپسی کے قابل نہیں۔" },
  "returns.qty": { en: "Qty", ur: "تعداد" },
  "returns.status": { en: "Status", ur: "حیثیت" },
  "returns.refund": { en: "Refund", ur: "رقم کی واپسی" },
  "returns.exchange": { en: "Exchange", ur: "تبادلہ" },
  "returns.storeCredit": { en: "Store credit", ur: "اسٹور کریڈٹ" },
  "returns.windowNote": { en: "Returns accepted within 14 days of delivery.", ur: "ترسیل کے 14 دن کے اندر واپسی قبول کی جاتی ہے۔" },

  // Common
  "common.loading": { en: "Loading…", ur: "لوڈ ہو رہا ہے…" },
  "common.back": { en: "Back", ur: "واپس" },
  "common.cancel": { en: "Cancel", ur: "منسوخ کریں" },
  "common.submit": { en: "Submit", ur: "جمع کروائیں" },
  "common.close": { en: "Close", ur: "بند کریں" },
};

export const RETURN_REASONS: { value: string; en: string; ur: string }[] = [
  { value: "DEFECTIVE", en: "Defective / not working", ur: "خراب / کام نہیں کر رہا" },
  { value: "DAMAGED_SHIPPING", en: "Damaged in shipping", ur: "ترسیل میں نقصان" },
  { value: "WRONG_ITEM", en: "Wrong item received", ur: "غلط چیز موصول ہوئی" },
  { value: "NOT_AS_DESCRIBED", en: "Not as described", ur: "تفصیل کے مطابق نہیں" },
  { value: "SIZE_FIT", en: "Size / fit issue", ur: "سائز / فٹ کا مسئلہ" },
  { value: "CHANGED_MIND", en: "Changed my mind", ur: "میں نے ارادہ بدل لیا" },
  { value: "OTHER", en: "Other", ur: "دیگر" },
];
