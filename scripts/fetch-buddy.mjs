import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { pipeline } from "node:stream/promises";

const directory = "build/models";
const name = "nomic-embed-text-v1.5.Q8_0.gguf";
const revision = "0188c9bf409793f810680a5a431e7b899c46104c";
const expected = "3e24342164b3d94991ba9692fdc0dd08e3fd7362e0aacc396a9a5c54a544c3b7";
const source = "https://huggingface.co/nomic-ai/nomic-embed-text-v1.5-GGUF/resolve/" + revision + "/" + name;
const target = directory + "/" + name;

async function verify(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest("hex") !== expected) throw new Error("Unexpected model checksum for " + file);
}

await mkdir(directory, { recursive: true });
try {
  await verify(target);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  const temp = target + "." + process.pid + ".part";
  try {
    console.log("Downloading the optional Nomic embedding model (146 MB) from Hugging Face…");
    const response = await fetch(source, { signal: AbortSignal.timeout(600000) });
    if (!response.ok || !response.body) throw new Error("Model download failed with HTTP " + response.status);
    await pipeline(response.body, createWriteStream(temp, { flags: "wx" }));
    await verify(temp);
    await rename(temp, target);
  } finally {
    await rm(temp, { force: true });
  }
}
console.log("Verified " + target);
