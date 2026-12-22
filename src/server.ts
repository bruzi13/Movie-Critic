import { Config } from './config/Config';
import { Container } from './container';

const { server } = new Container(new Config());

const shutdown = (): void => {
  server.stop().then(
    () => process.exit(0),
    () => process.exit(1),
  );
};

process.once('SIGINT', shutdown).once('SIGTERM', shutdown);

server.start().catch((error: unknown) => {
  console.error('Failed to start server', error);
  process.exit(1);
});
