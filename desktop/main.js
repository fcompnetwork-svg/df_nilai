const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(app.getPath('userData'), 'server-config.json');

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
      if (data && typeof data.serverUrl === 'string' && data.serverUrl.trim()) {
        return data;
      }
    }
  } catch {
    // ignore invalid config
  }
  return null;
}

function saveConfig(serverUrl) {
  fs.writeFileSync(
    CONFIG_PATH,
    JSON.stringify({ serverUrl: serverUrl.trim().replace(/\/+$/, '') }, null, 2),
    'utf-8'
  );
}

let mainWindow = null;

function openConnectScreen() {
  if (mainWindow) {
    mainWindow.loadFile(path.join(__dirname, 'connect.html'));
  }
}

function openServerUrl(serverUrl) {
  if (!mainWindow) return;
  mainWindow.loadURL(serverUrl).catch(() => {
    dialog.showErrorBox(
      'Gagal Terhubung ke Server',
      `Tidak dapat membuka alamat:\n${serverUrl}\n\nPastikan koneksi internet/VPN aktif dan alamat server benar.`
    );
    openConnectScreen();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    title: 'Daftar Nilai & Daftar Hadir — SMP Negeri 1 Sampang',
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  const menu = Menu.buildFromTemplate([
    {
      label: 'Aplikasi',
      submenu: [
        {
          label: 'Muat Ulang',
          accelerator: 'CmdOrCtrl+R',
          click: () => mainWindow && mainWindow.reload(),
        },
        {
          label: 'Ganti Alamat Server (Domain/VPN)',
          click: () => openConnectScreen(),
        },
        { type: 'separator' },
        { role: 'quit', label: 'Keluar' },
      ],
    },
  ]);
  Menu.setApplicationMenu(menu);

  const cfg = loadConfig();
  if (cfg && cfg.serverUrl) {
    openServerUrl(cfg.serverUrl);
  } else {
    openConnectScreen();
  }
}

ipcMain.handle('get-server-url', () => {
  const cfg = loadConfig();
  return cfg ? cfg.serverUrl : '';
});

ipcMain.handle('save-server-url', (_event, url) => {
  const clean = String(url || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(clean)) {
    throw new Error('Alamat server harus diawali http:// atau https://');
  }
  saveConfig(clean);
  openServerUrl(clean);
  return true;
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

