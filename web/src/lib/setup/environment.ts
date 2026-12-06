import { constants } from "node:fs";
import { chmod, copyFile } from "node:fs/promises";
import { join } from "node:path";

export async function prepareEnvironment(root: string) {
  const destination = join(root, ".env");
  try {
    await copyFile(
      join(root, ".env.example"),
      destination,
      constants.COPYFILE_EXCL,
    );
    await chmod(destination, 0o600);
    return { created: true };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "EEXIST"
    )
      return { created: false };
    throw error;
  }
}
