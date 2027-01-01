import { Config } from '../config/Config';
import { Container } from '../container';
import { registerSchema } from '../modules/auth/auth.schemas';

const seed = async (): Promise<void> => {
  const admin = registerSchema.parse({
    username: 'admin',
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  });
  const { database, seeder } = new Container(new Config());
  try {
    await database.connect();
    await seeder.run(admin);
    console.info(`Database is ready. Admin: ${admin.email}`);
  } finally {
    await database.disconnect();
  }
};

seed().catch((error: unknown) => {
  console.error('Failed to seed the database', error);
  process.exitCode = 1;
});
