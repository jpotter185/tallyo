// Lets Node run the TypeScript in src/ and tests/ directly, for `npm test`.
import { register } from "node:module";

register("./hooks.mjs", import.meta.url);
