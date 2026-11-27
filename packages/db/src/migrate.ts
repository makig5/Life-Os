import path from "node:path";
import { getDb } from "./client";
import { migrateAndSeed } from "./migrate-lib";
import { dataDir } from "./paths";

migrateAndSeed(getDb());
console.log(`Database ready at ${path.join(dataDir(), "life-os.sqlite")}`);
