/**
 * The storefront's real pages, listed from the app itself when this screen was built.
 * تحرير القالب in the old dashboard edited Twig files; here the templates are these
 * React pages, so the screen shows them instead of an editor that cannot save.
 */
export const THEME_PAGES: { route: string; file: string }[] = [
  {
    "route": "/",
    "file": "apps/web/app/[locale]/(store)/page.tsx"
  },
  {
    "route": "/[slug]",
    "file": "apps/web/app/[locale]/(store)/[slug]/page.tsx"
  },
  {
    "route": "/account/account",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/page.tsx"
  },
  {
    "route": "/account/account/addresses",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/addresses/page.tsx"
  },
  {
    "route": "/account/account/downloads",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/downloads/page.tsx"
  },
  {
    "route": "/account/account/edit",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/edit/page.tsx"
  },
  {
    "route": "/account/account/newsletter",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/newsletter/page.tsx"
  },
  {
    "route": "/account/account/orders",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/orders/page.tsx"
  },
  {
    "route": "/account/account/orders/[id]",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/orders/[id]/page.tsx"
  },
  {
    "route": "/account/account/orders/[id]/invoice",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/orders/[id]/invoice/page.tsx"
  },
  {
    "route": "/account/account/password",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/password/page.tsx"
  },
  {
    "route": "/account/account/returns",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/returns/page.tsx"
  },
  {
    "route": "/account/account/reward-points",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/reward-points/page.tsx"
  },
  {
    "route": "/account/account/transactions",
    "file": "apps/web/app/[locale]/(store)/account/(secure)/transactions/page.tsx"
  },
  {
    "route": "/account/forgot",
    "file": "apps/web/app/[locale]/(store)/account/forgot/page.tsx"
  },
  {
    "route": "/account/login",
    "file": "apps/web/app/[locale]/(store)/account/login/page.tsx"
  },
  {
    "route": "/account/register",
    "file": "apps/web/app/[locale]/(store)/account/register/page.tsx"
  },
  {
    "route": "/account/reset",
    "file": "apps/web/app/[locale]/(store)/account/reset/page.tsx"
  },
  {
    "route": "/brands",
    "file": "apps/web/app/[locale]/(store)/brands/page.tsx"
  },
  {
    "route": "/cart",
    "file": "apps/web/app/[locale]/(store)/cart/page.tsx"
  },
  {
    "route": "/category/[id]",
    "file": "apps/web/app/[locale]/(store)/category/[id]/page.tsx"
  },
  {
    "route": "/checkout",
    "file": "apps/web/app/[locale]/(store)/checkout/page.tsx"
  },
  {
    "route": "/checkout/success",
    "file": "apps/web/app/[locale]/(store)/checkout/success/page.tsx"
  },
  {
    "route": "/compare",
    "file": "apps/web/app/[locale]/(store)/compare/page.tsx"
  },
  {
    "route": "/contact",
    "file": "apps/web/app/[locale]/(store)/contact/page.tsx"
  },
  {
    "route": "/offers",
    "file": "apps/web/app/[locale]/(store)/offers/page.tsx"
  },
  {
    "route": "/order/[token]",
    "file": "apps/web/app/[locale]/(store)/order/[token]/page.tsx"
  },
  {
    "route": "/product/[id]",
    "file": "apps/web/app/[locale]/(store)/product/[id]/page.tsx"
  },
  {
    "route": "/products",
    "file": "apps/web/app/[locale]/(store)/products/page.tsx"
  },
  {
    "route": "/returns/request",
    "file": "apps/web/app/[locale]/(store)/returns/request/page.tsx"
  },
  {
    "route": "/search",
    "file": "apps/web/app/[locale]/(store)/search/page.tsx"
  },
  {
    "route": "/sitemap",
    "file": "apps/web/app/[locale]/(store)/sitemap/page.tsx"
  },
  {
    "route": "/store/[id]",
    "file": "apps/web/app/[locale]/(store)/store/[id]/page.tsx"
  },
  {
    "route": "/stores",
    "file": "apps/web/app/[locale]/(store)/stores/page.tsx"
  },
  {
    "route": "/wishlist",
    "file": "apps/web/app/[locale]/(store)/wishlist/page.tsx"
  }
];
