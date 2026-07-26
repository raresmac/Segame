import { app, BrowserWindow } from 'electron';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { DatabaseService } from './services/DatabaseService';
import { SettingsRepository } from './services/SettingsRepository';
import { GameRepository } from './services/GameRepository';
import { CollectionRepository } from './services/CollectionRepository';
import { LibrarySyncService } from './services/LibrarySyncService';
import { IpcController } from './ipc/IpcController';

dotenv.config();

/**
 * Core Application Manager encapsulating Electron startup, window creation, and dependency injection.
 */
export class AppManager {
  private mainWindow: BrowserWindow | null = null;
  private dbService: DatabaseService;
  private settingsRepo!: SettingsRepository;
  private gameRepo!: GameRepository;
  private collectionRepo!: CollectionRepository;
  private syncService!: LibrarySyncService;
  private ipcController!: IpcController;

  constructor() {
    this.dbService = new DatabaseService();
  }

  /**
   * Boots the application services, initializes database connections, and creates the main window.
   */
  async bootstrap(): Promise<void> {
    const db = await this.dbService.initialize();

    // Instantiate Repositories & Services
    this.settingsRepo = new SettingsRepository(db);
    this.gameRepo = new GameRepository(db, this.settingsRepo);
    this.collectionRepo = new CollectionRepository(db);
    this.syncService = new LibrarySyncService(db, this.settingsRepo);

    // Initialize IPC Controller with service dependencies
    this.ipcController = new IpcController(
      this.settingsRepo,
      this.gameRepo,
      this.collectionRepo,
      this.syncService,
      () => this.mainWindow
    );
    this.ipcController.registerHandlers();

    // Bind Electron Lifecycle Events
    await app.whenReady();
    this.createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        this.createWindow();
      }
    });

    app.on('window-all-closed', () => {
      if (process.platform !== 'darwin') {
        app.quit();
      }
    });
  }

  /**
   * Configures and creates the primary BrowserWindow interface.
   */
  private createWindow(): void {
    this.mainWindow = new BrowserWindow({
      width: 1280,
      height: 800,
      title: 'Segame',
      backgroundColor: '#0c0e12',
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    this.mainWindow.setMenuBarVisibility(false);
    this.mainWindow.webContents.setZoomFactor(1.2);

    const isDev = !app.isPackaged;
    if (isDev) {
      this.mainWindow.loadURL('http://localhost:3000');
    } else {
      this.mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
    }
  }
}
