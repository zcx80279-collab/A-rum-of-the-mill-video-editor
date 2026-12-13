const { app, BrowserWindow, dialog, shell } = require('electron');
const net = require('node:net');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

// Fixed port: saved settings belong to this address, so it must not change between runs.
const PORT = 47823;
const URL_APP = `http://127.0.0.1:${PORT}/`;
const smokeTest = process.argv.includes('--smoke-test');
let win;

const portIsFree = () => new Promise(resolve => {
  const probe = net.createServer()
    .once('error', () => resolve(false))
    .once('listening', () => probe.close(() => resolve(true)))
    .listen(PORT, '127.0.0.1');
});

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(URL_APP)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('앱 내부 서버가 시작되지 않았습니다.');
}

async function start() {
  if (!(await portIsFree())) throw new Error(`다른 프로그램이 ${PORT}번 포트를 쓰고 있어 실행할 수 없습니다.`);
  process.env.NODE_ENV = 'production';
  process.env.PORT = String(PORT);
  await import(pathToFileURL(path.join(__dirname, 'server.mjs')).href);
  await waitForServer();

  win = new BrowserWindow({ width: 1440, height: 900, minWidth: 420, minHeight: 600, backgroundColor: '#0e0f12', autoHideMenuBar: true, show: !smokeTest });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  await win.loadURL(URL_APP);

  if (smokeTest) {
    await new Promise(r => setTimeout(r, 2000));
    const cards = await win.webContents.executeJavaScript("document.querySelectorAll('.workspace-card').length");
    console.log(`smoke test: ${cards} workspace cards`);
    app.exit(cards === 4 ? 0 : 1);
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start).catch(error => {
    console.error(error);
    if (!smokeTest) dialog.showErrorBox('나의 미디어 작업실', error.message);
    app.exit(1);
  });
}
