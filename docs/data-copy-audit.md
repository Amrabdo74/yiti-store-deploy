# Data-copy audit — old store vs new store

Read-only. Nothing was written to either database.

**Sources.** phpMyAdmin (`auth-db863.hstgr.io`, opened from hPanel → websites → yitistore.com →
databases) for both databases: `u278707806_yiti` (the old store) and `u278707806_yitinew` (the new one).
Row counts come from each database's structure page (`information_schema.table_rows`), read on
2026-12-14 02:41 local. Those counts are InnoDB estimates, so six tables were re-counted exactly from
their browse page and every one matched its estimate: old `oc_order` 3,636, `oc_customer` 3,103,
`oc_return` 19, `oc_review` 24, `oc_user` 13, `oc_banner` 10.

## Verdict

- **Missing schema: none.** Every table the old database has, the new one has too. 218 tables in the
  old store, 220 in the new.
- **Missing rows: none.** No table holds rows in the old store and none in the new one.
- **Added by us:** one table, `oc_yiti_contact_message` (the new store's contact form).
- **Changed since the copy: everything that differs.** All remaining differences point the same way —
  the new store has *more* rows than the old one, because of our own work in it: orders, customers,
  admins, returns, reviews, settings, sessions.

## Every table whose count differs

| table | old | new | delta | what it is |
| --- | --- | --- | --- | --- |
| oc_order | 3636 | 3642 | +6 | orders (test orders placed while building) |
| oc_order_product | 4804 | 4811 | +7 | order lines |
| oc_order_total | 10793 | 10811 | +18 | order totals |
| oc_order_history | 3768 | 3773 | +5 | order status history |
| oc_customer | 3103 | 3112 | +9 | customers |
| oc_return | 19 | 24 | +5 | return requests (the ones our verification created) |
| oc_return_history | 4 | 9 | +5 | return status history |
| oc_review | 24 | 25 | +1 | product reviews |
| oc_user | 13 | 17 | +4 | admin accounts |
| oc_setting | 479 | 488 | +9 | store settings |
| oc_coupon | 92 | 93 | +1 | coupons |
| oc_coupon_history | 3 | 4 | +1 | coupon redemptions |
| oc_cart | 964 | 965 | +1 | abandoned carts |
| oc_product | 3963 | 3966 | +3 | products |
| oc_product_description | 7928 | 7931 | +3 | product names and descriptions |
| oc_product_image | 4802 | 4804 | +2 | product pictures |
| oc_product_to_store | 3969 | 3972 | +3 | product-to-store links |
| oc_purpletree_vendor_products | 2186 | 2188 | +2 | seller products |
| oc_purpletree_vendor_stores | 582 | 586 | +4 | seller stores |
| oc_journal3_newsletter | 280 | 281 | +1 | newsletter subscribers |
| oc_session | 1234 | 1271 | +37 | live sessions (a moving table) |
| oc_customer_online | 205 | 198 | -7 | who is online right now (a moving table) |

The last two are not data: they are the store's own session and presence tables and move by themselves.

## Empty in both databases

`oc_custom_field` and its four companion tables, `oc_recurring`, `oc_recurring_description`,
`oc_customer_approval`, `oc_translation`, `oc_ka_vendor`, `oc_ka_vendor_description`,
`oc_order_recurring`, `oc_order_recurring_transaction`, `oc_store`, `oc_voucher_history`,
`oc_upload`, `oc_product_to_download`.

This corrects an assumption made earlier in the work: those screens looked like gaps because the old
admin's list pages showed one row each, but that row is the table's own "no results" row, not data. The
old store genuinely has nothing there, so the empty screens in the new dashboard are correct.

## Repairs proposed

None. There is nothing missing to copy, and no table needs a re-import. The only rows in the new
store that the old one does not have are rows our own work created (six test orders and their lines,
five return requests with their history, one review, four admin accounts, settings, seller stores).
Deleting those would be a cleanup of our test data, not a data-copy repair, and it is the user's call
whether he wants it done.

## One count checked by hand: اشتراكات البائع

The old admin's اشتراكات البائع screen shows 7 rows; the new dashboard lists 6. The table behind it,
`oc_purpletree_vendor_plan_subscription`, holds **6 rows in the old database and 6 in the new one** — the
same rows, copied across. The seventh row on the old screen is the table's own trailing row, not a
subscription. Nothing is missing, and nothing needs repairing.

## Counts behind the four editor gaps

Read from the new database on 2026-12-14 05:00, to answer whether the editors we have not wired yet would
show real data or start empty. Exact counts come from each table's browse page; the one marked (estimate)
is the structure page's InnoDB figure.

| table | rows | what it holds |
| --- | --- | --- |
| oc_coupon_product | 14 | which products a coupon is limited to |
| oc_coupon_category | 8 (estimate) | which categories a coupon is limited to |
| oc_customer_affiliate | 35 | the customer editor's company, website, tracking, tax, payment method, cheque, PayPal, bank name, branch, swift code and account fields |
| oc_category_filter | 1 | the filters attached to a category |
| oc_category_to_store | 326 | the stores a category shows in |
| oc_information_to_store | 9 | the stores an information page shows in |
| oc_ka_vendor | 0 | seller records; empty in both databases, so the seller logo field has nothing behind it |

For scale: oc_coupon holds 93 rows, oc_category 330, oc_information 9.

So every one of the four editor gaps has a table with data in the new database. None of them needs schema
work or a data copy; each needs the editor to read and write the table that is already there.
