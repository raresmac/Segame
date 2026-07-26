import { AppManager } from './app';

/**
 * Main Process entry point. Instantiates and boots the application container.
 */
const application = new AppManager();
application.bootstrap().catch((error) => {
  console.error('[Segame] Fatal application startup error:', error);
});
