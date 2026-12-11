# Schema generator

`parse_sql.py` and `gen_prisma.py` turned an OpenCart structure dump into
`prisma/schema/*.prisma`. The dump itself is deliberately **not** in this
repository (it is a database export, and dumps never belong in a public repo),
so the scripts are kept as a record of how the schema was produced. Re-running
them needs a local copy of the structure file, which stays outside git.
