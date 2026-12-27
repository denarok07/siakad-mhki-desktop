const {
  app,
  BrowserWindow,
  Menu,
  shell,
  session,
  dialog,
  ipcMain
} = require('electron');
const path = require('path');
const fs = require('fs');

// Pastikan kompatibilitas penuh iframe sandbox Google Apps Script (script.google.com -> googleusercontent.com)
app.commandLine.appendSwitch(
  'disable-features',
  'ThirdPartyStoragePartitioning,TrackingProtection3pcd'
);

const APP_ID = 'ac.id.iaini.mhki.siakad.desktop';
const SESSION_PARTITION = 'persist:siakad-s2-mhki';
app.setAppUserModelId(APP_ID);

function bacaConfig() {
  try {
    const cfgPath = path.join(__dirname, '..', 'config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return {
      appTitle: 'SIAKAD Pascasarjana (S2) MHKI — IAI Nurul Iman',
      shortName: 'SIAKAD S2 MHKI',
      gasExecUrl: 'https://script.google.com/macros/s/GANTI_DEPLOYMENT_ID_MHKI/exec',
      campusWebsite: 'https://iaini.ac.id',
      startFullscreenKiosk: false
    };
  }
}

const CONFIG = bacaConfig();
let mainWindow = null;
let splashWindow = null;

function urlSudahDikonfigurasi(url) {
  return (
    typeof url === 'string' &&
    url.startsWith('https://script.google.com/macros/s/') &&
    !url.includes('GANTI_DEPLOYMENT_ID_MHKI')
  );
}

function bangunUrlPortal(tabParam) {
  const base = String(CONFIG.gasExecUrl || '').trim();
  if (!tabParam) return base;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}tab=${encodeURIComponent(tabParam)}`;
}

function buatSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 450,
    height: 320,
    frame: false,
    resizable: false,
    movable: true,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    backgroundColor: '#031F1C',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.on('closed', () => {
    splashWindow = null;
  });
}

function tutupSplashDanTampilkanUtama() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
  }
  if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
    mainWindow.maximize();
    if (CONFIG.startFullscreenKiosk) {
      mainWindow.setFullScreen(true);
    }
    mainWindow.show();
    mainWindow.focus();
  }
}

function siapkanSessionDanUnduhan() {
  const ses = session.fromPartition(SESSION_PARTITION);

  ses.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowed = [
      'clipboard-read',
      'clipboard-sanitized-write',
      'media',
      'fullscreen',
      'notifications'
    ];
    callback(allowed.includes(permission));
  });

  // Tangani unduhan PDF (Kartu SPP, KHS, Transkrip, BAP Sidang Tesis) secara native di Windows
  ses.on('will-download', (event, item) => {
    let fileName = item.getFilename() || `DOKUMEN_S2_MHKI_${Date.now()}.pdf`;
    const mime = item.getMimeType() || '';
    if (mime === 'application/pdf' && !fileName.toLowerCase().endsWith('.pdf')) {
      fileName += '.pdf';
    }
    const defaultSavePath = path.join(app.getPath('downloads'), fileName);

    item.setSaveDialogOptions({
      title: 'Simpan Dokumen Resmi SIAKAD S2 MHKI',
      defaultPath: defaultSavePath,
      filters: [
        { name: 'Dokumen PDF Resmi (*.pdf)', extensions: ['pdf'] },
        { name: 'Semua File (*.*)', extensions: ['*'] }
      ]
    });

    item.once('done', (e, state) => {
      if (state === 'completed' && mainWindow && !mainWindow.isDestroyed()) {
        const savedPath = item.getSavePath();
        dialog
          .showMessageBox(mainWindow, {
            type: 'info',
            title: 'Unduhan Selesai — SIAKAD S2 MHKI',
            message: 'Dokumen berhasil disimpan ke komputer.',
            detail: savedPath,
            buttons: ['Buka Dokumen Sekarang', 'Tampilkan di Folder', 'Tutup'],
            defaultId: 0,
            cancelId: 2
          })
          .then(({ response }) => {
            if (response === 0) shell.openPath(savedPath);
            else if (response === 1) shell.showItemInFolder(savedPath);
          })
          .catch(() => {});
      }
    });
  });
}

function bukaJendelaPratinjauDokumen(targetUrl) {
  const child = new BrowserWindow({
    width: 1080,
    height: 760,
    minWidth: 720,
    minHeight: 520,
    title: 'Pratinjau Naskah / Dokumen — SIAKAD S2 MHKI',
    backgroundColor: '#FFFFFF',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    parent: mainWindow || undefined,
    webPreferences: {
      partition: SESSION_PARTITION,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const childMenu = Menu.buildFromTemplate([
    {
      label: '🖨️ Cetak Dokumen',
      accelerator: 'CmdOrCtrl+P',
      click: () => child.webContents.print({ printBackground: true })
    },
    {
      label: '🌐 Buka di Browser Default',
      click: () => shell.openExternal(child.webContents.getURL() || targetUrl)
    },
    {
      label: '✕ Tutup Jendela',
      accelerator: 'CmdOrCtrl+W',
      click: () => child.close()
    }
  ]);
  child.setMenu(childMenu);
  child.loadURL(targetUrl);
}

function pasangMenuAplikasi() {
  const template = [
    {
      label: 'Portal S2 MHKI',
      submenu: [
        {
          label: '🏠 Beranda & Login Portal',
          click: () => muatPortalUtama('')
        },
        {
          label: '📅 Jadwal Kuliah Hybrid (Luring & Online)',
          click: () => muatPortalUtama('jadwal')
        },
        {
          label: '📚 Profil, Visi-Misi & Kurikulum S2',
          click: () => muatPortalUtama('kurikulum')
        },
        {
          label: '💳 Skema Biaya SPP & 5 Gerbang Tesis',
          click: () => muatPortalUtama('biaya')
        },
        { type: 'separator' },
        {
          label: '🖨️ Cetak Halaman Aktif',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (mainWindow) mainWindow.webContents.print({ printBackground: true });
          }
        },
        {
          label: '🧹 Ganti Pengguna / Bersihkan Sesi Anjungan',
          accelerator: 'CmdOrCtrl+Shift+Delete',
          click: () => resetSesiAnjungan()
        },
        { type: 'separator' },
        {
          label: '🚪 Keluar Aplikasi',
          accelerator: 'Alt+F4',
          role: 'quit'
        }
      ]
    },
    {
      label: 'Pintasan Login',
      submenu: [
        {
          label: '🎓 Login Mahasiswa Pascasarjana (S2)',
          click: () => muatPortalUtama('login_mhs')
        },
        {
          label: '👨‍🏫 Login Dosen Pascasarjana (S2)',
          click: () => muatPortalUtama('login_dsn')
        },
        {
          label: '🏛️ Login Pengelola (Kaprodi / Bendahara / Akademik)',
          click: () => muatPortalUtama('login_adm')
        }
      ]
    },
    {
      label: 'Tampilan & Lab',
      submenu: [
        {
          label: '🔄 Muat Ulang Portal',
          accelerator: 'F5',
          click: () => muatPortalUtama('')
        },
        { type: 'separator' },
        {
          label: '🔍 Perbesar Tampilan (Zoom In)',
          accelerator: 'CmdOrCtrl+=',
          click: () => ubahZoom(0.1)
        },
        {
          label: '🔎 Perkecil Tampilan (Zoom Out)',
          accelerator: 'CmdOrCtrl+-',
          click: () => ubahZoom(-0.1)
        },
        {
          label: '💯 Ukuran Normal (100%)',
          accelerator: 'CmdOrCtrl+0',
          click: () => setZoomNormal()
        },
        { type: 'separator' },
        {
          label: '🖥️ Layar Penuh / Mode Anjungan TU',
          accelerator: 'F11',
          click: () => {
            if (mainWindow) mainWindow.setFullScreen(!mainWindow.isFullScreen());
          }
        }
      ]
    },
    {
      label: 'Bantuan',
      submenu: [
        {
          label: '↗ Buka Portal S2 di Browser Eksternal',
          click: () => {
            if (urlSudahDikonfigurasi(CONFIG.gasExecUrl)) {
              shell.openExternal(CONFIG.gasExecUrl);
            }
          }
        },
        {
          label: '🌐 Website Resmi IAI Nurul Iman (iaini.ac.id)',
          click: () => shell.openExternal(CONFIG.campusWebsite || 'https://iaini.ac.id')
        },
        { type: 'separator' },
        {
          label: 'ℹ️ Tentang SIAKAD S2 MHKI Desktop',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'Tentang SIAKAD S2 MHKI Desktop',
              message: 'SIAKAD Pascasarjana (S2) MHKI — Versi Desktop Windows v1.0.0',
              detail:
                'Program Studi Magister Hukum Keluarga Islam (MHKI)\n' +
                'Institut Agama Islam Nurul Iman (IAINI) Parung — Bogor\n\n' +
                'Fitur Desktop:\n' +
                '• Sesi Terisolasi Anti-Bentrok Akun Google PC Lab/TU\n' +
                '• Unduh & Cetak Langsung PDF 1 Lembar (Kartu SPP, KHS, Transkrip, BAP)\n' +
                '• Peluncur Otomatis Zoom Kelas B Online & Pratinjau Naskah Tesis'
            });
          }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function ubahZoom(delta) {
  if (!mainWindow) return;
  const cur = mainWindow.webContents.getZoomFactor();
  const next = Math.max(0.6, Math.min(2.0, Math.round((cur + delta) * 10) / 10));
  mainWindow.webContents.setZoomFactor(next);
}

function setZoomNormal() {
  if (!mainWindow) return;
  mainWindow.webContents.setZoomFactor(1.0);
}

async function resetSesiAnjungan() {
  if (!mainWindow) return;
  const ses = session.fromPartition(SESSION_PARTITION);
  await ses.clearStorageData();
  await ses.clearCache();
  muatPortalUtama('');
}

function muatPortalUtama(tabParam) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!urlSudahDikonfigurasi(CONFIG.gasExecUrl)) {
    mainWindow.loadFile(path.join(__dirname, 'offline.html'), {
      query: { reason: 'unconfigured' }
    });
    return;
  }
  mainWindow.loadURL(bangunUrlPortal(tabParam));
}

function buatMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 820,
    minWidth: 940,
    minHeight: 620,
    show: false,
    title: CONFIG.appTitle || 'SIAKAD Pascasarjana (S2) MHKI — IAI Nurul Iman',
    backgroundColor: '#F2F6F5',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    webPreferences: {
      partition: SESSION_PARTITION,
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false
    }
  });

  // Kunci ukuran penuh #sandboxFrame Google Apps Script agar bebas sisa white-screen
  mainWindow.webContents.on('did-finish-load', () => {
    const currentUrl = mainWindow.webContents.getURL() || '';
    if (currentUrl.includes('script.google.com')) {
      mainWindow.webContents
        .insertCSS(
          `html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; height: 100% !important; overflow: hidden !important; background: #F2F6F5 !important; }
           #sandboxFrame, iframe { position: fixed !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100vw !important; height: 100vh !important; border: none !important; }`
        )
        .catch(() => {});
    }
    tutupSplashDanTampilkanUtama();
  });

  mainWindow.webContents.on(
    'did-fail-load',
    (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return; // -3 = ERR_ABORTED (redirect normal GAS)
      mainWindow.loadFile(path.join(__dirname, 'offline.html'), {
        query: { reason: 'offline', desc: errorDescription || '' }
      });
      tutupSplashDanTampilkanUtama();
    }
  );

  // Arahkan Zoom/WA ke aplikasi eksternal & Google Docs/Drive ke jendela pratinjau pendamping
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!url || url === 'about:blank') return { action: 'allow' };

    if (/zoom\.us|meet\.google\.com|wa\.me|whatsapp\.com|^mailto:/i.test(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }

    if (/drive\.google\.com\/uc\?.*export=download/i.test(url)) {
      mainWindow.webContents.downloadURL(url);
      return { action: 'deny' };
    }

    if (/docs\.google\.com|drive\.google\.com/i.test(url)) {
      bukaJendelaPratinjauDokumen(url);
      return { action: 'deny' };
    }

    if (/^https?:\/\//i.test(url) && !url.includes('script.google.com') && !url.includes('googleusercontent.com')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }

    return { action: 'allow' };
  });

  muatPortalUtama('');

  // Pengaman: pastikan jendela utama tetap muncul walau koneksi lambat
  setTimeout(tutupSplashDanTampilkanUtama, 5500);
}

// Kunci Single-Instance agar klik ganda shortcut tidak menumpuk jendela
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    siapkanSessionDanUnduhan();
    pasangMenuAplikasi();
    buatSplashWindow();
    buatMainWindow();
  });
}

ipcMain.on('siakad:reload-portal', () => muatPortalUtama(''));
ipcMain.on('siakad:reset-session', () => resetSesiAnjungan());
ipcMain.on('siakad:open-external', (_, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    shell.openExternal(url);
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
