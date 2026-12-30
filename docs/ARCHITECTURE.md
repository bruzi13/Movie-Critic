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

1. כל שכבה מכירה רק את השכבה שמתחתיה, ורק דרך interface (למשל `MovieRepository`, לא `MongoMovieRepository`).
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
├── types/
│   └── express.d.ts          # הרחבת Request בשדה user
├── core/
│   ├── database/             # MongoDatabase (חיבור, syncIndexes ו-transactions), TransactionRunner, MongoRepository (תרגום duplicate key)
│   ├── docs/                 # OpenApiDocument, DocsModule, apiResponses (עזרי תיעוד)
│   ├── errors/               # AppError וכל תתי-המחלקות
│   ├── http/                 # BaseController, RouteModule, HttpServer
│   ├── logging/              # Logger (interface)
│   ├── middlewares/          # ErrorHandler, RequestValidator, Authenticator
│   ├── pagination/           # paginationSchema, Pagination, Page<T>
│   ├── policies/             # OwnershipPolicy
│   ├── security/             # PasswordHasher + BcryptPasswordHasher, TokenService + JwtTokenService
│   └── validation/           # objectIdSchema, idParamsSchema
├── modules/
│   ├── health/               # HealthModule
│   ├── auth/                 # AuthModule, AuthController, AuthService, auth.schemas, auth.docs
│   ├── users/                # User, UserRepository, user.model, MongoUserRepository,
│   │                         #   UserService, UserController, UsersModule, user.schemas, user.docs
│   ├── movies/               # אותו מבנה כמו users
│   ├── reviews/              # אותו מבנה כמו users
│   └── ratings/              # RatingService: חישוב ממוצע ומספר ביקורות
└── scripts/
    ├── seed.ts               # נקודת כניסה: npm run seed
    ├── Seeder.ts             # יצירת admin ראשוני, ונתוני דוגמה אם אין סרטים
    └── sampleData.ts         # סרטים וביקורות לדוגמה
scripts/
└── LocalMongo.ts             # MongoDB מקומי לפיתוח (npm run dev:db)
tests/
├── unit/                     # services מול Fake repositories בזיכרון
├── integration/              # repositories מול mongodb-memory-server
├── api/                      # supertest מקצה לקצה
└── support/                  # InMemoryMongo, TestApp, fakes/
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

| שדה                       | סוג             | אילוצים                                                                             |
| ------------------------- | --------------- | ----------------------------------------------------------------------------------- |
| `title`                   | string          | חובה, עד 200 תווים                                                                  |
| `releaseYear`             | number          | שלם, בין 1888 לשנה הנוכחית + 5                                                      |
| `genres`                  | `Genre[]`       | enum, לפחות ערך אחד                                                                 |
| `director`                | string          | חובה                                                                                |
| `cast`                    | string[]        | רשימת שחקנים                                                                        |
| `description`             | string          | עד 2000 תווים                                                                       |
| `createdBy`               | ObjectId → User | ה-admin שיצר את הסרט. לתיעוד בלבד, לא משמש להרשאות (nullable). ב-API מוצג שם המשתמש |
| `averageRating`           | number \| null  | ערך מחושב (denormalized)                                                            |
| `reviewCount`             | number          | ערך מחושב, ברירת מחדל 0                                                             |
| `createdAt` / `updatedAt` | Date            | timestamps                                                                          |

**Genre (enum):** Action, Adventure, Animation, Comedy, Crime, Documentary, Drama, Family, Fantasy, History, Horror, Music, Mystery, Romance, SciFi, Thriller, War, Western.

**אינדקסים:**

- `{ title, releaseYear }` ייחודי וללא תלות באותיות גדולות/קטנות, כדי למנוע כפילות של אותו סרט.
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
- `{ movie, createdAt }` ו-`{ movie, rating }`, לשליפת הביקורות של סרט לפי מיון.
- `{ user, createdAt }`, לשליפת הביקורות של משתמש.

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

- **Authentication:** `authenticate` מאמת JWT מה-header `Authorization: Bearer <token>`, טוען את המשתמש מה-DB ומצמיד אותו ל-`req.user`. ב-payload יש רק `sub`, כך שמשתמש שנמחק או ששונה לו ה-role מושפע מיד.
- **Role:** `authorize('admin')` ברמת ה-route. כך מוגנים כל נתיבי הכתיבה של סרטים וכל נתיבי ניהול המשתמשים.
- **בעלות (ביקורות בלבד):** נבדקת בשכבת ה-Service באמצעות `OwnershipPolicy`: הבעלים או admin. זה כלל עסקי שדורש לטעון את המסמך, ולכן הוא לא שייך ל-route.

---

## 6. כללים עסקיים

1. **מחיקת סרט** מוחקת גם את כל הביקורות שלו, בתוך transaction, כך שלא נשארות ביקורות יתומות. לכן MongoDB רץ כ-replica set: בפיתוח דרך `npm run dev:db`, ובבדיקות עם `MongoMemoryReplSet`.
2. **חישוב הדירוג:** אחרי כל יצירה, עריכה או מחיקה של ביקורת, `RatingService.recalculate(movieId)` מריץ aggregation ושומר ב-Movie את `averageRating` (מעוגל לספרה אחת אחרי הנקודה) ואת `reviewCount`. בחרנו לחשב מחדש במקום לעדכן בהפרש (increment), כי זה תמיד מדויק וקל לבדיקה.
3. **סרט ללא ביקורות** מחזיר `averageRating: null`, ולא 0.
4. **מחיקת משתמש (admin):** הביקורות שלו נמחקות והדירוגים של הסרטים הרלוונטיים מחושבים מחדש. הסרטים שהוסיף נשארים, ו-`createdBy` הופך ל-`null`.
5. **עדכונים** נעשים ב-`PATCH` (עדכון חלקי). אי אפשר לשנות דרכו שדות מחושבים (`averageRating`, `reviewCount`) או את `createdBy`.
6. **Login שגוי** מחזיר תמיד "Invalid credentials", בלי לחשוף אם האימייל קיים.
7. **ה-admin הראשון** נוצר דרך `npm run seed` ממשתני סביבה. הרצה חוזרת לא משנה אותו, ומשתמש רגיל קיים לא מקודם ל-admin. אין endpoint פתוח שמאפשר הרשמה כ-admin.
8. **משתמש רגיל לא יכול לשנות לעצמו role.**
9. **דירוג ללא טקסט:** `rating` הוא חובה ו-`text` אופציונלי. טקסט שאחרי trim נשאר ריק נשמר כאילו לא נשלח.
10. **ממוצע:** כל ציון הוא מספר שלם, והממוצע מוצג עם ספרה אחת אחרי הנקודה. לדוגמה, הציונים 7, 8, 8 נותנים ממוצע 7.7.
11. **admin לא יכול לשנות לעצמו role ולא למחוק את עצמו**, כך שהמערכת לא תישאר בלי admin.
12. **שם משתמש ואימייל ייחודיים בלי תלות באותיות גדולות או קטנות.** אימייל נשמר ב-lowercase, ושם המשתמש נשמר כפי שנכתב.
13. **שמות במקום מזהים:** ה-DB והשירותים עובדים עם id, אבל מי שכתב ביקורת (`author`) או הוסיף סרט (`createdBy`) מוצג ב-API בשם המשתמש בלבד.
14. **פעולות כתיבה על ביקורות** (יצירה, עריכה, מחיקה) וחישוב הדירוג רצים ב-transaction אחת דרך `TransactionRunner`. גם מחיקת סרט ומחיקת משתמש, עם כל מה שנגרר מהן.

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

- `search` מחפש חלק ממילה, בלי תלות באותיות גדולות/קטנות, ב-`title`, `director`, `cast` ו-`description` ("matr" מוצא את "The Matrix"). הטקסט מטופל כמחרוזת רגילה ולא כ-regex.
- `director` מחפש חלק משם הבמאי. `genre`, `year` ו-`minRating` הם התאמה מדויקת או סף.
- ברירת המחדל של `sort` היא `newest`. ברירת המחדל של `order` היא `asc` ל-`title` ו-`desc` לכל השאר.
- `PATCH /movies/:id` עם body ריק מחזיר 400.
- `GET /movies/top` ממיין לפי ממוצע, ובשוויון לפי מספר הביקורות. `limit` עד 100, ו-`minReviews` לפחות 1.

### Reviews

| Method | Path                       | הרשאה          | הערות                               |
| ------ | -------------------------- | -------------- | ----------------------------------- |
| GET    | `/movies/:movieId/reviews` | –              | `?page=&limit=&sort=newest\|rating` |
| POST   | `/movies/:movieId/reviews` | 🔒             | 201, או 409 אם כבר קיימת ביקורת     |
| GET    | `/reviews/:id`             | –              |                                     |
| PATCH  | `/reviews/:id`             | 🔒 בעלים/admin |                                     |
| DELETE | `/reviews/:id`             | 🔒 בעלים/admin | 204                                 |
| GET    | `/users/:userId/reviews`   | –              | ביקורות של משתמש                    |

- ביקורת מחזירה `author` (שם המשתמש) ו-`text: null` כשאין טקסט.
- ב-`PATCH`, ‏`text` ריק או `null` מוחק את הטקסט. אם `text` לא נשלח, הוא לא משתנה.
- רשימת ביקורות של סרט או משתמש שלא קיימים מחזירה 404.

### Users

| Method | Path              | הרשאה                   |
| ------ | ----------------- | ----------------------- |
| GET    | `/users`          | 🔒 admin                |
| GET    | `/users/:id`      | 🔒 admin או המשתמש עצמו |
| PATCH  | `/users/:id/role` | 🔒 admin                |
| DELETE | `/users/:id`      | 🔒 admin                |

### Docs

- `GET /docs`: ‏Swagger UI
- `GET /docs/openapi.json`: מסמך OpenAPI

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

- **ולידציה:** סכמות zod מגדירות את `body`, `params` ו-`query` של כל endpoint. ה-middleware `RequestValidator` בודק אותן לפני ה-controller, מחליף אותן בערכים המפוענחים (כולל trim, ברירות מחדל והסרת שדות לא מוכרים), ומחזיר 400 עם פירוט של כל השדות השגויים.
- **Swagger:** הספרייה `@asteasolutions/zod-to-openapi` מייצרת את מסמך OpenAPI מאותן סכמות, כך שהתיעוד תמיד מסונכרן עם הקוד.
  - כל `RouteModule` מספק `docs` משלו (קובץ `*.docs.ts`): תקציר, הרשאה ותגובות. סכמות הבקשה נלקחות מ-`*.schemas.ts`.
  - `DocsModule` מגיש את Swagger UI ב-`/api/v1/docs` ואת המסמך ב-`/api/v1/docs/openapi.json`, עם כפתור Authorize ל-JWT.
  - בדיקת API משווה את ה-routes שהאפליקציה מגישה ל-routes המתועדים, כך ש-endpoint לא מתועד מכשיל את הבדיקות.
- **היררכיית שגיאות:**
  ```
  AppError (abstract: statusCode, code)
  ├── BadRequestError       400  (JSON שבור)
  ├── ValidationError       400
  ├── UnauthorizedError     401
  ├── ForbiddenError        403
  ├── NotFoundError         404
  ├── ConflictError         409
  ├── PayloadTooLargeError  413
  ├── TooManyRequestsError  429
  └── InternalError         500
  ```
- **ErrorHandler גלובלי:** ממפה `AppError` לסטטוס ולפורמט האחיד. שגיאה לא צפויה נרשמת בלוג ומוחזרת כ-500 גנרי, כך שהודעות פנימיות לא מגיעות ללקוח.
- **תרגום שגיאות Mongo:** נעשה ב-Repository, דרך מחלקת הבסיס `MongoRepository`: duplicate key (11000) הופך ל-`ConflictError` עם הודעה לפי השדה. כך Mongoose לא דולף לשכבת `core`. מזהים לא תקינים נחסמים מראש בוולידציה של ה-params (`idParamsSchema`).
- **מיפוי לישויות domain:** כל Repository ממיר מסמך DB לישות domain במתודה פרטית, כך ש-`passwordHash`, `_id` ו-`__v` לא דולפים החוצה.

---

## 9. אבטחה

- סיסמאות: `bcryptjs` עם 12 rounds. סיסמה של 8–72 בתים, עם אות אחת וספרה אחת לפחות.
- הגנה מפני גילוי משתמשים: ב-login עם אימייל שלא קיים עדיין מתבצעת השוואת hash, כדי שזמן התגובה יהיה זהה.
- JWT מסוג HS256, חתום עם `JWT_SECRET`, ותפוגה לפי `JWT_TTL_SECONDS`.
- `helmet` ו-`cors`.
- `express-rate-limit` על נתיבי `/auth`: עד `AUTH_RATE_LIMIT` בקשות ב-15 דקות לכל IP.
- מגבלת גודל על ה-body: `express.json({ limit: '100kb' })`.
- `.env` לא נכנס ל-git. במקומו יש `.env.example`.

**משתני סביבה:** `NODE_ENV`, `PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_TTL_SECONDS`, `BCRYPT_ROUNDS`, `AUTH_RATE_LIMIT`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

---

## 10. מיפוי SOLID

| עיקרון                       | יישום                                                                                                                                                                       |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S**: Single Responsibility | Controller מטפל ב-HTTP בלבד, Service בלוגיקה, Repository בנתונים. `RatingService` אחראי רק על חישוב דירוג, ו-`JwtTokenService` רק על טוקנים                                 |
| **O**: Open/Closed           | סוג שגיאה חדש הוא מחלקה שיורשת מ-`AppError`, בלי שינוי ב-`errorHandler`. אפשר להחליף אלגוריתם hash בלי לגעת ב-`AuthService`                                                 |
| **L**: Liskov Substitution   | `MongoMovieRepository` ו-`InMemoryMovieRepository` (לבדיקות) מקיימים את אותו חוזה, והשירות לא מבחין ביניהם                                                                  |
| **I**: Interface Segregation | `ReviewService` תלוי רק ב-`MovieReader` (`exists`), `RatingService` רק ב-`MovieRatingWriter` (`updateRating`), ו-`MovieService` רק ב-`MovieReviewRemover` (`deleteByMovie`) |
| **D**: Dependency Inversion  | השירותים תלויים ב-`UserRepository`, `PasswordHasher` ו-`TokenService`. ה-`container.ts` מזריק את המימושים                                                                   |

**דוגמה לחתימה:**

```ts
export class ReviewService {
  constructor(
    private readonly reviews: ReviewRepository,
    private readonly movies: MovieReader,
    private readonly users: UserReader,
    private readonly ratings: RatingCalculator,
    private readonly ownership: OwnershipPolicy,
    private readonly transactions: TransactionRunner,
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
- **תשתית בדיקות (`tests/support`):** `InMemoryMongo` מרים replica set בזיכרון. `TestApp` בונה את ה-`Container` האמיתי מול Mongo בזיכרון, מנקה את המסד לפני כל בדיקה, ומספק את `signUp(username, role)`. ב-`fakes/` יש מימושים בזיכרון של ה-interfaces לבדיקות unit.
- **הרצה:** Jest רץ עם `--experimental-vm-modules`, כי הדרייבר של MongoDB טוען את `os` ב-dynamic `import()`. בלי הדגל ה-handshake מול השרת נכשל.

---

## 12. כלים ותהליך עבודה

- **כלי פיתוח:** ESLint (typescript-eslint במצב strict) ו-Prettier. מריצים `lint`, `typecheck` ו-`test` לפני כל commit.
- **Git:** ראו סעיף 12.1.
- **מסד נתונים לפיתוח:** MongoDB מקומי, בלי התקנה. `npm run dev:db` מרים replica set על פורט 27018 ושומר את הנתונים ב-`.data/mongo` (לא נכנס ל-git). בהרצה הראשונה יורד קובץ ה-MongoDB. לכל מפתח יש מסד משלו, ואפשר לעבור ל-Atlas על ידי שינוי `MONGO_URI` ב-`.env`.
- **סקריפטים:** `dev:db`, `dev`, `build`, `start`, `test`, `test:unit`, `test:int`, `test:api`, `seed`, `lint`, `format`, `typecheck`.

### 12.1 מדיניות Git (מחייבת)

**Branches**

- `main`: גרסאות משוחררות בלבד (ההגשה). מתעדכן רק ב-PR מ-`development`.
- `development`: ענף האינטגרציה. כל עבודה נכנסת אליו דרך PR.
- שני הענפים תמיד במצב שעובר build ובדיקות, ואין אליהם push ישיר.
- `main` מוגן ב-GitHub: merge רק דרך PR, בלי force push ובלי מחיקה.
- כל עבודה מתבצעת ב-branch קצר מועד שנפתח מ-`development` העדכני, ונמחק אחרי ה-merge.

```
feature/* ─PR─▶ development ─PR (release)─▶ main + tag
```

- **מוסכמת שמות:** `<type>/<short-kebab-description>`

| type        | שימוש                        | דוגמה                               |
| ----------- | ---------------------------- | ----------------------------------- |
| `feature/`  | יכולת חדשה                   | `feature/movies-crud`               |
| `fix/`      | תיקון באג                    | `fix/rating-rounding`               |
| `test/`     | הוספת בדיקות בלבד            | `test/review-service-edge-cases`    |
| `refactor/` | שינוי מבנה בלי שינוי התנהגות | `refactor/extract-ownership-policy` |
| `docs/`     | תיעוד                        | `docs/architecture`                 |
| `chore/`    | תשתית, כלים, תלויות          | `chore/project-skeleton`            |

- כל branch עוסק בנושא אחד. אם צץ נושא נוסף, פותחים לו branch נפרד.

**Commits**: לפי [Conventional Commits](https://www.conventionalcommits.org/)

```
<type>(<scope>): <subject>

<body: למה ומה, לא איך (אופציונלי)>
```

- **types:** `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `ci`, `build`, `style`, `perf`
- **scopes:** `auth`, `users`, `movies`, `reviews`, `ratings`, `core`, `config`, `docs`, `deps`
- **subject:** באנגלית, בגוף ציווי (imperative), באות קטנה, בלי נקודה בסוף, עד 72 תווים. לדוגמה: `feat(movies): add text search endpoint`
- **commit אטומי:** שינוי לוגי אחד, שמתקמפל ועובר בדיקות. לא מערבבים refactor עם feature.
- **TDD ב-commits:** כותבים קודם את הבדיקה, אבל עושים לה commit יחד עם המימוש שמעביר אותה. כך כל commit ירוק.
- אסור לעשות commit ל-`.env`, ל-`node_modules`, ל-`dist` או ל-`coverage` (מוגדרים ב-`.gitignore`).

**Pull Requests**

- PR קטן וממוקד. הכותרת בפורמט Conventional Commit.
- התיאור כולל: מה השתנה, למה, איך לבדוק, ו-checklist (בדיקות נוספו, Swagger עודכן, lint עובר).
- ה-merge מותנה ב-`typecheck`, `lint` ו-`test` עוברים. בשלב זה האישור הוא ידני: בעל הריפו בודק וממזג את ה-PR.
- PR של עבודה מכוון ל-`development`. PR ל-`main` נפתח רק מ-`development`, בשחרור גרסה.
- **אסטרטגיית merge:** ל-`development` ב-Squash and merge, כך שכל PR הופך ל-commit נקי אחד עם כותרת ה-PR. מ-`development` ל-`main` ב-merge commit רגיל, כדי ששני הענפים יישארו עם אותה היסטוריה.
- לפני merge מעדכנים את ה-branch מול `development` (rebase) ופותרים קונפליקטים מקומית.

**Releases**

- tag לפי SemVer על ה-merge ל-`main` של גרסת ההגשה: `v1.0.0`.

### סדר מימוש

1. שלד: tsconfig, ESLint, Jest, Config, App, ErrorHandler
2. Auth ו-Users (כולל שירותי security)
3. Swagger, ואחריו Movies: CRUD, חיפוש, סינון, מיון ו-pagination
4. Reviews ו-RatingService, `GET /movies/top` ו-cascade במחיקת סרט
5. ניהול משתמשים (admin), seed
6. השלמת Swagger, README וסרטון הדגמה

---

## 13. החלטות שהוכרעו

| #   | נושא                              | החלטה                                                          |
| --- | --------------------------------- | -------------------------------------------------------------- |
| 1   | דירוג                             | ציון שלם בין 1 ל-10. הממוצע מוצג עם ספרה אחת אחרי הנקודה       |
| 2   | ביקורות למשתמש על כל סרט          | אחת בלבד, נאכף באינדקס ייחודי ומחזיר 409                       |
| 3   | ניהול סרטים (הוספה, עריכה, מחיקה) | admin בלבד                                                     |
| 4   | מחיקת סרט                         | מחיקה גם של כל הביקורות שלו (cascade, ב-transaction)           |
| 5   | טקסט ביקורת                       | אופציונלי. אפשר לדרג בלי טקסט                                  |
| 6   | חיפוש סרטים                       | חיפוש חלקי (regex מוגן) במקום text index, שמוצא רק מילים שלמות |
| 7   | `GET /movies/top` ו-cascade       | נבנים בשלב 4 יחד עם הביקורות                                   |
| 8   | `PATCH` עם body ריק               | 400                                                            |
| 9   | הצגת משתמשים ב-API                | שם משתמש בלבד בביקורות ובסרטים. ה-id נשאר בתוך המערכת          |
