import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";

const bundle = await build({
  stdin: {
    contents: `import { createRoot } from "react-dom/client";
      import Dashboard from "./src/apartment/Dashboard";
      createRoot(document.querySelector("#demo")).render(<Dashboard offline/>);`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  bundle: true, minify: true, write: false, jsx: "automatic",
  outfile: "build/demo.js", define: { "process.env.NODE_ENV": '"production"' },
});
const css = bundle.outputFiles.find(file => file.path.endsWith(".css")).text;
const js = bundle.outputFiles.find(file => file.path.endsWith(".js")).text;
await mkdir("build", { recursive: true });
await writeFile("build/Apartment-4B.html", `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
<title>Apartment 4B · BursarBuddy</title><style>${css}</style></head>
<body><div id="demo"></div><script>${js}</script></body></html>`);
console.log("Open build/Apartment-4B.html in a browser.");
