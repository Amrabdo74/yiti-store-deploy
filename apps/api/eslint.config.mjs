import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**"] },
  ...tseslint.configs.recommended,
  {
    rules: {
      // Nest's DI reads constructor parameter types at runtime, so the
      // metadata decorators are load-bearing even when nothing calls them.
      "@typescript-eslint/no-extraneous-class": "off",
    },
  },
);
