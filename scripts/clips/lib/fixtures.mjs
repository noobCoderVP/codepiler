// The projects the clips open when the app's sample project isn't enough.

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import JSZip from "jszip";

const DIR = join(".clips", "fixtures");

/**
 * CodePiler's own logic and stores, without tests, as they were at one commit: a real
 * project with real heavy files, and the same one at every recording.
 */
export function codepilerZip() {
    mkdirSync(DIR, { recursive: true });
    const path = resolve(DIR, "codepiler.zip");
    execFileSync("git", [
        "archive",
        "--format=zip",
        "--prefix=codepiler/",
        `--output=${path}`,
        "24bb58f",
        "--",
        "src/lib",
        "src/store",
        "package.json",
        ":(exclude)*.test.ts"
    ]);
    return path;
}

/** A small app with everything that shouldn't reach a chatbot. Every credential is fake. */
export async function leakyZip() {
    mkdirSync(DIR, { recursive: true });
    const files = {
        ".env": "DATABASE_URL=postgres://demo:demo@localhost/demo\n",
        ".env.example": "DATABASE_URL=\n",
        "credentials.json": '{ "note": "fake" }\n',
        "config/id_rsa": "fake key\n",
        "package.json": '{\n    "name": "photo-uploads",\n    "version": "1.0.0"\n}\n',
        "package-lock.json": "{}\n",
        "dist/bundle.js": "console.log('built');\n",
        "src/index.ts":
            'import { createServer } from "node:http";\nimport { handleUpload } from "./upload";\n\ncreateServer(handleUpload).listen(3000);\n',
        "src/upload.ts":
            'import type { IncomingMessage, ServerResponse } from "node:http";\nimport { savePhoto } from "./storage";\n\nexport async function handleUpload(req: IncomingMessage, res: ServerResponse) {\n    const url = await savePhoto(req);\n    res.end(JSON.stringify({ url }));\n}\n',
        // the example key from AWS's own documentation: the right shape, and it opens nothing
        "src/storage.ts":
            'import type { Readable } from "node:stream";\n\nconst accessKeyId = "AKIAIOSFODNN7EXAMPLE";\nconst bucket = "https://photos.example.com";\n\nexport async function savePhoto(photo: Readable) {\n    const key = `${Date.now()}.jpg`;\n    await fetch(`${bucket}/${key}`, {\n        method: "PUT",\n        headers: { "x-access-key": accessKeyId },\n        body: photo as unknown as BodyInit\n    });\n    return `${bucket}/${key}`;\n}\n'
    };
    for (let i = 0; i < 240; i++) files[`node_modules/package-${i}/index.js`] = "\n";

    const zip = new JSZip();
    for (const [path, content] of Object.entries(files)) zip.file(`photo-uploads/${path}`, content);
    const path = resolve(DIR, "photo-uploads.zip");
    writeFileSync(path, await zip.generateAsync({ type: "nodebuffer" }));
    return path;
}

/** All of the app's source without tests, as it was when the architecture preset was added. */
export function codepilerSourceZip() {
    mkdirSync(DIR, { recursive: true });
    const path = resolve(DIR, "codepiler-src.zip");
    execFileSync("git", [
        "archive",
        "--format=zip",
        "--prefix=codepiler/",
        `--output=${path}`,
        "ae04e86",
        "--",
        "src",
        "package.json",
        ":(exclude)*.test.ts",
        ":(exclude)*.test.tsx"
    ]);
    return path;
}
