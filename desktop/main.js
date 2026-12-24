"use strict";
const {app, BrowserWindow, Menu, protocol, net, session, shell} = require("electron");
const path = require("path"), {pathToFileURL} = require("url");
const WEB = path.join(__dirname, "web"), HOME = "app://qr-iraq/index.html";

protocol.registerSchemesAsPrivileged([{scheme:"app", privileges:{standard:true, secure:true, supportFetchAPI:true}}]);
app.setAppUserModelId("io.github.alialsaffar.qriraq");
const ours = u => { try { const x = new URL(u); return x.protocol === "app:" && x.host === "qr-iraq"; } catch { return false; } };
const outside = u => { try { if (["http:", "https:", "mailto:", "tel:", "sms:"].includes(new URL(u).protocol)) shell.openExternal(u).catch(() => {}); } catch {} };

let win;
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle("app", r => {
      const f = path.normalize(path.join(WEB, decodeURIComponent(new URL(r.url).pathname)));
      return f.startsWith(WEB + path.sep) ? net.fetch(pathToFileURL(f).toString()) : new Response("", {status:404});
    });
    // الكاميرا والنسخ فقط، ولصفحة التطبيق نفسها فقط. لا صوت ولا موقع
    const ok = (p, d) => p === "clipboard-sanitized-write" || (p === "media" && ![...(d.mediaTypes || []), d.mediaType].includes("audio"));
    session.defaultSession.setPermissionRequestHandler((w, p, cb, d) => cb(ours(d.requestingUrl || w.getURL()) && ok(p, d)));
    session.defaultSession.setPermissionCheckHandler((w, p, o, d) => ours(o || (w && w.getURL()) || "") && ok(p, d));
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({width:1120, height:760, minWidth:400, minHeight:600, title:"QR-IRAQ", backgroundColor:"#143f94", icon:path.join(WEB, "icons/icon-512.png"),
      webPreferences:{contextIsolation:true, nodeIntegration:false, sandbox:true, spellcheck:false}});
    win.webContents.setWindowOpenHandler(({url}) => { outside(url); return {action:"deny"}; });
    win.webContents.on("will-navigate", (e, url) => { if (!ours(url)) { e.preventDefault(); outside(url); } });
    win.loadURL(HOME);
  });
  app.on("window-all-closed", () => app.quit());
}
