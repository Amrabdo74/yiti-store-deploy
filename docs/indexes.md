# Storefront indexes

The storefront reads the old OpenCart tables directly, so the indexes are the
old schema's. These are the ones the new pages depend on, and the extra ones
the query layer needs. The `@@index` declarations live in `prisma/schema/`;
this file is the SQL to apply to a live database **after review**, because
adding an index writes to the database and that is a deliberate step, not a
side effect of deploying code.

## Already there (from OpenCart)

| Table | Index | Used by |
| --- | --- | --- |
| `oc_product_to_category` | `(category_id)` | category listings |
| `oc_category` | `(parent_id)` | category tree and children |
| `oc_category_description` | `(name)` | category tiles resolved by name |
| `oc_product` | `(manufacturer_id)` | brand filter |
| `oc_product_description` | `(product_id, language_id)` PK | every product read |
| `oc_review` | `(product_id, status, rating)` | approved reviews |
| `oc_product_image`, `oc_product_special`, `oc_product_discount` | `(product_id)` | product page |

## Added in `prisma/schema/` (apply with the SQL below)

```sql
-- Listing: status filter with newest-first ordering.
ALTER TABLE oc_product ADD INDEX storefront_status_date_added (status, date_added);

-- Listing: status filter with price ordering and price range filters.
ALTER TABLE oc_product ADD INDEX storefront_status_price (status, price);

-- Every listing is scoped to a store.
ALTER TABLE oc_product_to_store ADD INDEX storefront_store_id (store_id);

-- Descendants of a category (the IN list of a category listing).
ALTER TABLE oc_category_path ADD INDEX storefront_path_id (path_id);

-- Names inside one language.
ALTER TABLE oc_product_description ADD INDEX storefront_language_name (language_id, name);

-- Approved reviews of one product, newest first.
ALTER TABLE oc_review ADD INDEX storefront_reviews (product_id, status, date_added);
```

## Search: needs a decision, not an index

Free-text search uses `LIKE '%term%'` on `oc_product_description.name`,
`description`, `tag`, and on `oc_product.model` / `sku`. A leading wildcard
cannot use a normal index. The options, in order of effort:

1. **FULLTEXT** on `oc_product_description(name, description, tag)` and
   `MATCH ... AGAINST` for terms of 4+ characters, with the current `LIKE`
   kept as the fallback for short terms. Requires `ngram` parsing for Arabic
   and a write to the database.
2. **A search table** filled from the catalogue (product id, language, text),
   rebuilt on change. More work, no locking of the OpenCart tables.

Until one of these is chosen, search stays correct but does a table scan on
`oc_product_description` (roughly 8k rows for two languages), which is fine at
this catalogue size.

## Pagination

Listings use `LIMIT/OFFSET`. That is cheap for the first pages; a very deep
page (thousands of rows in) makes the database walk the offset. At 3,963
products the deepest page is ~165 rows of offset, so offset paging stays.

## Not done here

Nothing in this file has been executed against a database. No index was
created, dropped or changed.
