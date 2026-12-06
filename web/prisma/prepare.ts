import "dotenv/config";
import { prepareDatabaseFile } from "../src/lib/db/prepare";

await prepareDatabaseFile();
