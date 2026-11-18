export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'scope-enum': [2, 'always', ['auth', 'users', 'movies', 'reviews', 'ratings', 'core', 'config', 'docs', 'ci', 'deps']],
  },
};
