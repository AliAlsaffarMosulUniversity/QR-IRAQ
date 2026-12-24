// ينسخ ملفات الموقع إلى داخل برنامج الحاسوب
const fs = require("fs"), path = require("path"), from = process.env.WEB || path.join(__dirname, ".."), to = path.join(__dirname, "web");
fs.rmSync(to, {recursive:true, force:true}); fs.mkdirSync(to);
for (const f of ["index.html", "style.css", "app.js", "jsqr.js", "manifest.webmanifest", "fonts", "icons"]) fs.cpSync(path.join(from, f), path.join(to, f), {recursive:true});
fs.copyFileSync(path.join(from, "icons/icon-512.png"), path.join(__dirname, "icon.png"));
