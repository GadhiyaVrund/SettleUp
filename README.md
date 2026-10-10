# SettleUp — Full-Stack Expense Sharing App

SettleUp is a full-stack group-expense application. The repository is organized as a monorepo so the Flutter client and the TypeScript API can be developed and versioned together.

## Repository structure

```text
SettleUp/
├── frontend/   Flutter application for Android, web, and Windows
└── backend/    Express + TypeScript API with Prisma and PostgreSQL
```

## Frontend

The Flutter frontend contains the responsive user interface for balances, groups, expenses, settlements, activity, and profile settings.

- Detailed code explanation and viva guide: [`frontend/README.md`](frontend/README.md)
- Start the app:

  ```bash
  cd frontend
  flutter pub get
  flutter run
  ```

- Verify it:

  ```bash
  flutter test
  flutter analyze
  ```

## Backend

The backend is an Express 5 API written in TypeScript. Prisma provides the data model and database access, and the included migrations target PostgreSQL.

1. Copy `backend/.env.example` to `backend/.env`.
2. Set `DATABASE_URL` and `DIRECT_URL` for your PostgreSQL database.
3. Install dependencies and run the API:

   ```bash
   cd backend
   npm install
   npm run dev
   ```

Useful backend checks:

```bash
npm run typecheck
npm run build
```

Do not commit `backend/.env`; it may contain database credentials.

## Git remotes

- `origin` is the active full-project fork: `BandhiyaHardik/SettleUp`.
- `legacy-origin` preserves the previous frontend-only repository: `BandhiyaHardik/Project-7th-tmp`.

## Current integration status

The frontend and backend are now in one repository, but the Flutter screens still use in-memory sample data. Connecting the client to the API, completing authentication, and implementing all production CRUD flows are the next integration steps.
