import { context, showRetry } from './display';

if (context) {
  import('./main').catch((error) => {
    console.error(error);
    showRetry();
  });
} else showRetry();
