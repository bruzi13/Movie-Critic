import type { Movie } from '../../../src/modules/movies/Movie';
import type { User } from '../../../src/modules/users/User';
import { TestApp } from '../../support/TestApp';

const admin = { username: 'admin', email: 'admin@matrix.io', password: 'Password1' };

describe('Seeder', () => {
  const app = new TestApp();

  const movies = async (path = ''): Promise<Movie[]> => {
    const response = await app.http.get(`/api/v1/movies${path}`).expect(200);
    return (response.body as { data: Movie[] }).data;
  };

  it('creates an admin who can log in and sample movies with ratings', async () => {
    await app.seeder.run(admin);

    const login = await app.http.post('/api/v1/auth/login').send(admin).expect(200);
    expect((login.body as { data: { user: User } }).data.user.role).toBe('admin');
    expect(await movies()).toHaveLength(6);
    expect(await movies('?search=Matrix')).toMatchObject([
      { createdBy: 'admin', averageRating: 9, reviewCount: 3 },
    ]);
    expect(await movies('/top')).toHaveLength(4);
  });

  it('changes nothing when it runs again', async () => {
    await app.seeder.run(admin);
    const seeded = await movies();

    await app.seeder.run({ ...admin, password: 'Different1' });

    expect(await movies()).toEqual(seeded);
    await app.http.post('/api/v1/auth/login').send(admin).expect(200);
  });

  it('refuses to promote a regular user who owns the admin email', async () => {
    await app.signUp('admin');

    await expect(app.seeder.run(admin)).rejects.toThrow('Admin email belongs to a regular user');

    await app.http
      .post('/api/v1/auth/login')
      .send(admin)
      .expect(200, /"role":"user"/);
    expect(await movies()).toEqual([]);
  });
});
