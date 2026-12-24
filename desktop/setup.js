// يضغط البرنامج في ملف تثبيت واحد. يلزم وجود makensis (في أوبنتو: apt install nsis)
const {execFileSync} = require("child_process"), v = require("./package.json").version;
execFileSync("makensis", ["-V2", "-INPUTCHARSET", "UTF8", `-DVER=${v}`, "setup.nsi"], {cwd:__dirname, stdio:"inherit"});
