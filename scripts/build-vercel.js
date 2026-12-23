const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const outputDirectory = path.resolve(process.argv[2] || path.join(projectRoot, "public"));
const publicDirectory = path.join(projectRoot, "public");
const backendApiUrl = process.env.MASTER_BAN_PHP_API_URL;

if (outputDirectory === projectRoot || outputDirectory === path.dirname(projectRoot)) {
  throw new Error("Output directory must not overwrite the project root.");
}
if (backendApiUrl) {
  let parsedBackendUrl;
  try {
    parsedBackendUrl = new URL(backendApiUrl);
  } catch (error) {
    throw new Error("MASTER_BAN_PHP_API_URL must be a valid HTTPS URL.");
  }
  if (parsedBackendUrl.protocol !== "https:" || !parsedBackendUrl.pathname.endsWith("/api/index.php")) {
    throw new Error("MASTER_BAN_PHP_API_URL must use HTTPS and end with /api/index.php.");
  }
}

fs.mkdirSync(outputDirectory, { recursive: true });

function copyFile(source, destination = path.basename(source)) {
  fs.copyFileSync(path.join(projectRoot, source), path.join(outputDirectory, destination));
}

copyFile("app.css");
copyFile("app.js");
copyFile("data.js");
copyFile("saw.js");
copyFile("qris-dana.png");
copyFile("pembayaran-berhasil.mp3");

const html = fs.readFileSync(path.join(projectRoot, "kode_program.html"), "utf8");
fs.writeFileSync(path.join(outputDirectory, "kode_program.html"), html);

if (outputDirectory !== publicDirectory) {
  copyFile("public/index.html", "index.html");
}

console.log(`Vercel static site generated at ${outputDirectory}`);
