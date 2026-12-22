# Movie Critic: מסמך ארכיטקטורה

REST API לניהול מאגר סרטים וביקורות.
**Stack:** Node.js, Express, TypeScript, MongoDB (Mongoose), JWT, Swagger, Jest.

> סטטוס: מאושר. ההחלטות שהוכרעו מרוכזות בסעיף 13.

---

## 1. עקרונות מנחים

- **OOP:** כל רכיב הוא מחלקה עם אחריות מוגדרת, תלויות `private readonly`, ו-`strict: true` ב-TypeScript. אסור להשתמש ב-`any`.
- **SOLID:** כל שכבה תלויה ב-interface ולא במימוש. התלויות מוזרקות ב-constructor.
- **הפרדת אחריות:** ל-Routes, Controllers, Services ו-Repositories יש תפקיד אחד כל אחד.
- **מקור אמת אחד:** סכמות zod משמשות גם לולידציה וגם לתיעוד Swagger.
- **TDD:** כל feature מתחיל בבדיקה שנכשלת.

---

## 2. ארכיטקטורת שכבות

```
HTTP Request
   │
   ▼
Routes          ← הגדרת נתיבים וחיבור middlewares (authenticate, authorize, validate)
   │
   ▼
Controllers     ← תרגום HTTP ↔ קריאה לשירות. ללא לוגיקה עסקית
   │
   ▼
Services        ← לוגיקה עסקית והרשאות בעלות (תלויים ב-interfaces בלבד)
   │
   ▼
Repositories    ← גישה לנתונים. השכבה היחידה שמכירה את Mongoose
   │
   ▼
Mongoose Models → MongoDB
```

**כללים:**

1. כל שכבה מכירה רק את השכבה שמתחתיה, ורק דרך interface (למשל `IMovieRepository`, לא `MongoMovieRepository`).
2. החיבור בין המימושים קורה במקום אחד בלבד: `container.ts` (Composition Root).
3. Mongoose לא יוצא משכבת ה-Repository. השירותים עובדים עם ישויות domain ו-DTOs.

---

## 3. מבנה תיקיות

```
src/
├── app.ts                    # class App: בניית Express, middlewares, routes
├── server.ts                 # נקודת כניסה: חיבור ל-DB + listen
├── container.ts              # Composition Root: יצירה וחיבור של כל התלויות
├── config/
│   └── Config.ts             # טעינת env ובדיקת תקינות עם zod (fail fast)
├── core/
│   ├── errors/               # AppError + NotFoundError, ValidationError, ConflictError,
│   │                         #   UnauthorizedError, ForbiddenError
│   ├── middlewares/          # errorHandler, validate(schema), authenticate, authorize(roles)
│   ├── http/                 # BaseController, asyncHandler, Paginated<T>
│   ├── policies/             # OwnershipPolicy
│   └── security/             # IPasswordHasher + BcryptHasher, ITokenService + JwtTokenService
├── modules/
│   ├── auth/                 # auth.routes, AuthController, AuthService, auth.schemas
│   ├── users/                # user.model, IUserRepository, MongoUserRepository,
│   │                         #   UserService, UserController, user.routes, user.schemas, user.mapper
│   ├── movies/               # movie.model, IMovieRepository, MongoMovieRepository,
│   │                         #   MovieService, MovieController, movie.routes, movie.schemas, movie.mapper
│   ├── reviews/              # review.model, IReviewRepository, MongoReviewRepository,
│   │                         #   ReviewService, ReviewController, review.routes, review.schemas, review.mapper
│   └── ratings/              # RatingService: חישוב ממוצע ומספר ביקורות
├── docs/
│   └── openapi.ts            # יצירת מסמך OpenAPI מתוך סכמות zod
└── scripts/
    └── seed.ts               # יצירת admin ראשוני ונתוני דוגמה
tests/
├── unit/                     # services מול Fake repositories בזיכרון
├── integration/              # repositories מול mongodb-memory-server
└── api/                      # supertest מקצה לקצה
```

---

## 4. מודל הנתונים

### User

| שדה                       | סוג                 | אילוצים                               |
| ------------------------- | ------------------- | ------------------------------------- |
| `username`                | string              | ייחודי, 3–30 תווים                    |
| `email`                   | string              | ייחודי, lowercase, פורמט אימייל       |
| `passwordHash`            | string              | `select: false`, לא נחשף ב-API אף פעם |
| `role`                    | `'user' \| 'admin'` | ברירת מחדל `user`                     |
| `createdAt` / `updatedAt` | Date                | timestamps                            |

### Movie

| שדה                       | סוג             | אילוצים                                                       |
| ------------------------- | --------------- | ------------------------------------------------------------- |
| `title`                   | string          | חובה, עד 200 תווים                                            |
| `releaseYear`             | number          | שלם, בין 1888 לשנה הנוכחית + 5                                |
| `genres`                  | `Genre[]`       | enum, לפחות ערך אחד                                           |
| `director`                | string          | חובה                                                          |
| `cast`                    | string[]        | רשימת שחקנים                                                  |
| `description`             | string          | עד 2000 תווים                                                 |
| `createdBy`               | ObjectId → User | ה-admin שיצר את הסרט. לתיעוד בלבד, לא משמש להרשאות (nullable) |
| `averageRating`           | number \| null  | ערך מחושב (denormalized)                                      |
| `reviewCount`             | number          | ערך מחושב, ברירת מחדל 0                                       |
| `createdAt` / `updatedAt` | Date            | timestamps                                                    |

**Genre (enum):** Action, Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Fantasy, History, Horror, Music, Mystery, Romance, SciFi, Thriller, War, Western.

**אינדקסים:**

- `{ title, releaseYear }` ייחודי, כדי למנוע כפילות של אותו סרט.
- text index על `title`, `description`, `director` ו-`cast`, לחיפוש חופשי.
- `genres`, `releaseYear` ו-`averageRating`, לסינון ולמיון.

### Review

| שדה                       | סוג              | אילוצים                   |
| ------------------------- | ---------------- | ------------------------- |
| `movie`                   | ObjectId → Movie | חובה                      |
| `user`                    | ObjectId → User  | חובה                      |
| `rating`                  | integer          | חובה, מספר שלם בין 1 ל-10 |
| `text`                    | string           | אופציונלי, עד 2000 תווים  |
| `createdAt` / `updatedAt` | Date             | timestamps                |

**אינדקסים:**

- `{ movie, user }` ייחודי, כלומר ביקורת אחת למשתמש על כל סרט.
- `{ movie, createdAt }`, לשליפת הביקורות של סרט.

---

## 5. הרשאות

| פעולה                          | אורח | משתמש רשום        | בעל הביקורת | admin             |
| ------------------------------ | ---- | ----------------- | ----------- | ----------------- |
| צפייה וחיפוש של סרטים וביקורות | ✅   | ✅                | ✅          | ✅                |
| הוספה, עריכה או מחיקה של סרט   | ❌   | ❌                | –           | ✅                |
| כתיבת ביקורת                   | ❌   | ✅ (פעם אחת לסרט) | –           | ✅ (פעם אחת לסרט) |
| עריכה או מחיקה של ביקורת       | ❌   | ❌                | ✅          | ✅                |
| ניהול משתמשים                  | ❌   | ❌                | –           | ✅                |

**מימוש:**

- **Authentication:** `authenticate` מאמת JWT מה-header `Authorization: Bearer <token>` ומצמיד ל-request את `{ id, role }`.
- **Role:** `authorize('admin')` ברמת ה-route. כך מוגנים כל נתיבי הכתיבה של סרטים וכל נתיבי ניהול המשתמשים.
- **בעלות (ביקורות בלבד):** נבדקת בשכבת ה-Service באמצעות `OwnershipPolicy`: הבעלים או admin. זה כלל עסקי שדורש לטעון את המסמך, ולכן הוא לא שייך ל-route.

---

## 6. כללים עסקיים

1. **מחיקת סרט** מוחקת גם את כל הביקורות שלו, בתוך transaction, כך שלא נשארות ביקורות יתומות. לכן MongoDB רץ כ-replica set עם node יחיד: ב-docker-compose, ובבדיקות עם `MongoMemoryReplSet`.
2. **חישוב הדירוג:** אחרי כל יצירה, עריכה או מחיקה של ביקורת, `RatingService.recalculate(movieId)` מריץ aggregation ושומר ב-Movie את `averageRating` (מעוגל לספרה אחת אחרי הנקודה) ואת `reviewCount`. בחרנו לחשב מחדש במקום לעדכן בהפרש (increment), כי זה תמיד מדויק וקל לבדיקה.
3. **סרט ללא ביקורות** מחזיר `averageRating: null`, ולא 0.
4. **מחיקת משתמש (admin):** הביקורות שלו נמחקות והדירוגים של הסרטים הרלוונטיים מחושבים מחדש. הסרטים שהוסיף נשארים, ו-`createdBy` הופך ל-`null`.
5. **עדכונים** נעשים ב-`PATCH` (עדכון חלקי). אי אפשר לשנות דרכו שדות מחושבים (`averageRating`, `reviewCount`) או את `createdBy`.
6. **Login שגוי** מחזיר תמיד "Invalid credentials", בלי לחשוף אם האימייל קיים.
7. **ה-admin הראשון** נוצר דרך `scripts/seed.ts` ממשתני סביבה. אין endpoint פתוח שמאפשר הרשמה כ-admin.
8. **משתמש רגיל לא יכול לשנות לעצמו role.**
9. **דירוג ללא טקסט:** `rating` הוא חובה ו-`text` אופציונלי. טקסט שאחרי trim נשאר ריק נשמר כאילו לא נשלח.
10. **ממוצע:** כל ציון הוא מספר שלם, והממוצע מוצג עם ספרה אחת אחרי הנקודה. לדוגמה, הציונים 7, 8, 8 נותנים ממוצע 7.7.

---

## 7. API (`/api/v1`)

🔒 = דורש JWT

### Auth

| Method | Path             | הרשאה | תגובה                 |
| ------ | ---------------- | ----- | --------------------- |
| POST   | `/auth/register` | –     | 201 `{ user, token }` |
| POST   | `/auth/login`    | –     | 200 `{ user, token }` |
| GET    | `/auth/me`       | 🔒    | 200 `user`            |

### Movies

| Method | Path          | הרשאה    | הערות                                           |
| ------ | ------------- | -------- | ----------------------------------------------- |
| GET    | `/movies`     | –        | חיפוש, סינון, מיון ו-pagination (פירוט בהמשך)   |
| GET    | `/movies/top` | –        | `?limit=10&minReviews=3`, הסרטים המדורגים ביותר |
| GET    | `/movies/:id` | –        | כולל `averageRating` ו-`reviewCount`            |
| POST   | `/movies`     | 🔒 admin | 201                                             |
| PATCH  | `/movies/:id` | 🔒 admin | 200                                             |
| DELETE | `/movies/:id` | 🔒 admin | 204, cascade לביקורות                           |

**פרמטרי query של `GET /movies`:**
`search`, `genre`, `year`, `director`, `minRating`, `sort=rating|year|title|newest`, `order=asc|desc`, `page` (ברירת מחדל 1), `limit` (ברירת מחדל 20, מקסימום 100).

### Reviews

| Method | Path                       | הרשאה          | הערות                               |
| ------ | -------------------------- | -------------- | ----------------------------------- |
| GET    | `/movies/:movieId/reviews` | –              | `?page=&limit=&sort=newest\|rating` |
| POST   | `/movies/:movieId/reviews` | 🔒             | 201, או 409 אם כבר קיימת ביקורת     |
| GET    | `/reviews/:id`             | –              |                                     |
| PATCH  | `/reviews/:id`             | 🔒 בעלים/admin |                                     |
| DELETE | `/reviews/:id`             | 🔒 בעלים/admin | 204                                 |
| GET    | `/users/:userId/reviews`   | –              | ביקורות של משתמש                    |

### Users

| Method | Path              | הרשאה                   |
| ------ | ----------------- | ----------------------- |
| GET    | `/users`          | 🔒 admin                |
| GET    | `/users/:id`      | 🔒 admin או המשתמש עצמו |
| PATCH  | `/users/:id/role` | 🔒 admin                |
| DELETE | `/users/:id`      | 🔒 admin                |

### Docs

- `GET /api-docs`: ‏Swagger UI
- `GET /api-docs.json`: מסמך OpenAPI

### פורמט תגובה

```jsonc
// אובייקט בודד
{ "data": { ... } }

// רשימה
{ "data": [ ... ], "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 } }

// שגיאה
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "path": "rating", "message": "Must be between 1 and 10" }]
  }
}
```

### קודי סטטוס

| קוד             | מתי                                                     |
| --------------- | ------------------------------------------------------- |
| 200 / 201 / 204 | הצלחה / נוצר / נמחק                                     |
| 400             | ולידציה נכשלה או ObjectId לא תקין                       |
| 401             | חסר טוקן או שהטוקן לא תקין                              |
| 403             | אין הרשאה (פעולה של admin בלבד, או ביקורת של משתמש אחר) |
| 404             | המשאב לא נמצא                                           |
| 409             | כפילות (אימייל, סרט, ביקורת שנייה)                      |
| 429             | חריגה מ-rate limit                                      |
| 500             | שגיאה לא צפויה                                          |

---

## 8. ולידציה, שגיאות ותיעוד

- **ולידציה:** סכמות zod מגדירות את `body`, `params` ו-`query` של כל endpoint. ה-middleware `validate(schema)` בודק אותן לפני ה-controller ומחזיר 400 עם פירוט.
- **Swagger:** הספרייה `@asteasolutions/zod-to-openapi` מייצרת את מסמך OpenAPI מאותן סכמות, כך שהתיעוד תמיד מסונכרן עם הקוד.
- **היררכיית שגיאות:**
  ```
  AppError (abstract: statusCode, code)
  ├── ValidationError    400
  ├── UnauthorizedError  401
  ├── ForbiddenError     403
  ├── NotFoundError      404
  └── ConflictError      409
  ```
- **errorHandler גלובלי:** ממפה `AppError` לסטטוס ולפורמט האחיד. שגיאות Mongo מתורגמות לשגיאות domain: duplicate key (11000) הופך ל-`ConflictError`, ו-`CastError` הופך ל-`ValidationError`. שגיאה לא צפויה מחזירה 500 בלי stack trace בסביבת production.
- **Mappers:** ממירים מסמך DB ל-DTO, כך ש-`passwordHash` ו-`__v` לא דולפים החוצה.

---

## 9. אבטחה

- סיסמאות: `bcrypt` עם 12 rounds.
- JWT חתום עם `JWT_SECRET` ותפוגה לפי `JWT_EXPIRES_IN`.
- `helmet` ו-`cors`.
- `express-rate-limit` על נתיבי `/auth`.
- מגבלת גודל על ה-body: `express.json({ limit: '100kb' })`.
- `.env` לא נכנס ל-git. במקומו יש `.env.example`.

**משתני סביבה:** `NODE_ENV`, `PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `BCRYPT_ROUNDS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

---

## 10. מיפוי SOLID

| עיקרון                       | יישום                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **S**: Single Responsibility | Controller מטפל ב-HTTP בלבד, Service בלוגיקה, Repository בנתונים. `RatingService` אחראי רק על חישוב דירוג, ו-`JwtTokenService` רק על טוקנים |
| **O**: Open/Closed           | סוג שגיאה חדש הוא מחלקה שיורשת מ-`AppError`, בלי שינוי ב-`errorHandler`. אפשר להחליף אלגוריתם hash בלי לגעת ב-`AuthService`                 |
| **L**: Liskov Substitution   | `MongoMovieRepository` ו-`InMemoryMovieRepository` (לבדיקות) מקיימים את אותו חוזה, והשירות לא מבחין ביניהם                                  |
| **I**: Interface Segregation | `ReviewService` תלוי רק ב-`IMovieReader` (`exists`) וב-`IMovieRatingWriter` (`updateRating`), ולא בכל `IMovieRepository`                    |
| **D**: Dependency Inversion  | השירותים תלויים ב-`IUserRepository`, `IPasswordHasher` ו-`ITokenService`. ה-`container.ts` מזריק את המימושים                                |

**דוגמה לחתימה:**

```ts
export class ReviewService {
  constructor(
    private readonly reviews: IReviewRepository,
    private readonly movies: IMovieReader,
    private readonly ratings: IRatingCalculator,
    private readonly ownership: OwnershipPolicy,
  ) {}
}
```

---

## 11. אסטרטגיית בדיקות (TDD)

| רמה             | כלים                            | מה נבדק                                                                            |
| --------------- | ------------------------------- | ---------------------------------------------------------------------------------- |
| **Unit**        | Jest + ts-jest, Fakes בזיכרון   | שירותים: כללים עסקיים, הרשאות בעלות, חישוב ממוצע, מקרי קצה                         |
| **Integration** | mongodb-memory-server (ReplSet) | Repositories: חיפוש וסינון, אינדקסים ייחודיים, aggregation, transaction של cascade |
| **API**         | supertest                       | כל endpoint: סטטוסים, ולידציה, 401/403/404/409, פורמט תגובה                        |

- **מחזור העבודה:** 🔴 בדיקה שנכשלת, 🟢 מימוש מינימלי שמעביר אותה, 🔵 refactor.
- **הרצה:** Jest רץ עם `--experimental-vm-modules`, כי הדרייבר של MongoDB טוען את `os` ב-dynamic `import()`. בלי הדגל ה-handshake מול השרת נכשל.

---

## 12. כלים ותהליך עבודה

- **כלי פיתוח:** ESLint (typescript-eslint במצב strict) ו-Prettier. מריצים `lint`, `typecheck` ו-`test` לפני כל commit.
- **CI:** GitHub Actions מריץ lint, build ו-test על כל push ו-PR.
- **Git:** ראו סעיף 12.1.
- **הרצה מקומית:** `docker-compose.yml` מרים את MongoDB כ-replica set.
- **סקריפטים:** `dev`, `build`, `start`, `test`, `test:unit`, `test:int`, `test:api`, `seed`, `lint`, `format`, `typecheck`.

### 12.1 מדיניות Git (מחייבת)

**Branches**

- `main` מוגן: תמיד במצב שעובר build ובדיקות. אין push ישיר ואין force push. כל שינוי נכנס דרך PR בלבד.
- כל עבודה מתבצעת ב-branch קצר מועד שנפתח מ-`main` העדכני, ונמחק אחרי ה-merge.
- **מוסכמת שמות:** `<type>/<short-kebab-description>`

| type        | שימוש                        | דוגמה                               |
| ----------- | ---------------------------- | ----------------------------------- |
| `feature/`  | יכולת חדשה                   | `feature/movies-crud`               |
| `fix/`      | תיקון באג                    | `fix/rating-rounding`               |
| `test/`     | הוספת בדיקות בלבד            | `test/review-service-edge-cases`    |
| `refactor/` | שינוי מבנה בלי שינוי התנהגות | `refactor/extract-ownership-policy` |
| `docs/`     | תיעוד                        | `docs/architecture`                 |
| `chore/`    | תשתית, כלים, CI, תלויות      | `chore/project-skeleton`            |

- כל branch עוסק בנושא אחד. אם צץ נושא נוסף, פותחים לו branch נפרד.

**Commits**: לפי [Conventional Commits](https://www.conventionalcommits.org/)

```
<type>(<scope>): <subject>

<body: למה ומה, לא איך (אופציונלי)>
```

- **types:** `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `ci`, `build`, `style`, `perf`
- **scopes:** `auth`, `users`, `movies`, `reviews`, `ratings`, `core`, `config`, `docs`, `ci`
- **subject:** באנגלית, בגוף ציווי (imperative), באות קטנה, בלי נקודה בסוף, עד 72 תווים. לדוגמה: `feat(movies): add text search endpoint`
- **commit אטומי:** שינוי לוגי אחד, שמתקמפל ועובר בדיקות. לא מערבבים refactor עם feature.
- **TDD ב-commits:** כותבים קודם את הבדיקה, אבל עושים לה commit יחד עם המימוש שמעביר אותה. כך כל commit ירוק.
- אסור לעשות commit ל-`.env`, ל-`node_modules`, ל-`dist` או ל-`coverage` (מוגדרים ב-`.gitignore`).

**Pull Requests**

- PR קטן וממוקד. הכותרת בפורמט Conventional Commit.
- התיאור כולל: מה השתנה, למה, איך לבדוק, ו-checklist (בדיקות נוספו, Swagger עודכן, lint עובר).
- ה-merge מותנה ב-CI ירוק וב-approve אחד לפחות מבן הזוג השני.
- **אסטרטגיית merge:** Squash and merge, כך שכל PR הופך ל-commit נקי אחד ב-`main` עם כותרת ה-PR.
- לפני merge מעדכנים את ה-branch מול `main` (rebase) ופותרים קונפליקטים מקומית.

**Releases**

- tag לפי SemVer על גרסת ההגשה: `v1.0.0`.

### סדר מימוש

1. שלד: tsconfig, ESLint, Jest, Config, App, errorHandler, CI
2. Auth ו-Users (כולל שירותי security)
3. Movies: CRUD, אחר כך חיפוש, סינון, מיון ו-pagination
4. Reviews ו-RatingService
5. Cascade, ניהול משתמשים (admin), seed
6. השלמת Swagger, README וסרטון הדגמה

---

## 13. החלטות שהוכרעו

| #   | נושא                              | החלטה                                                    |
| --- | --------------------------------- | -------------------------------------------------------- |
| 1   | דירוג                             | ציון שלם בין 1 ל-10. הממוצע מוצג עם ספרה אחת אחרי הנקודה |
| 2   | ביקורות למשתמש על כל סרט          | אחת בלבד, נאכף באינדקס ייחודי ומחזיר 409                 |
| 3   | ניהול סרטים (הוספה, עריכה, מחיקה) | admin בלבד                                               |
| 4   | מחיקת סרט                         | מחיקה גם של כל הביקורות שלו (cascade, ב-transaction)     |
| 5   | טקסט ביקורת                       | אופציונלי. אפשר לדרג בלי טקסט                            |
