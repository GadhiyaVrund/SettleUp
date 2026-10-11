# Secure JWT + Refresh Token API Contract

This backend uses local PostgreSQL user identities and JWT access tokens instead of Clerk. The Flutter app should keep the access token in memory and attach it to every protected request with the `Authorization: Bearer <token>` header.

## Environment variables

Add the following to the local environment file, but do not commit secrets:

- `DATABASE_URL`
- `DIRECT_URL`
- `CLIENT_URL`
- `PORT=5000`
- `JWT_ACCESS_SECRET` (minimum 32 characters)
- `JWT_REFRESH_SECRET` (minimum 32 characters)
- `JWT_ACCESS_TOKEN_TTL=15m`
- `JWT_REFRESH_TOKEN_TTL=7d`

The backend fails startup when either JWT secret is missing or too short.

## Public endpoints

### POST /api/v1/auth/register

Request body:

```json
{
  "name": "Alex Smith",
  "email": "alex@example.com",
  "password": "StrongPass123!",
  "phone": "+15551234567"
}
```

Response:

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": "cuid",
    "name": "Alex Smith",
    "email": "alex@example.com",
    "phone": "+15551234567",
    "createdAt": "2026-10-11T00:00:00.000Z"
  }
}
```

### POST /api/v1/auth/login

Request body:

```json
{
  "email": "alex@example.com",
  "password": "StrongPass123!"
}
```

Response:

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "cuid",
      "name": "Alex Smith",
      "email": "alex@example.com",
      "phone": "+15551234567",
      "createdAt": "2026-10-11T00:00:00.000Z"
    },
    "accessToken": "<jwt>",
    "refreshToken": "<opaque refresh token>"
  }
}
```

### POST /api/v1/auth/refresh

Request body:

```json
{
  "refreshToken": "<opaque refresh token from login or previous refresh response>"
}
```

Response:

```json
{
  "success": true,
  "message": "Token refreshed successfully",
  "data": {
    "user": {
      "id": "cuid",
      "name": "Alex Smith",
      "email": "alex@example.com",
      "phone": "+15551234567",
      "createdAt": "2026-10-11T00:00:00.000Z"
    },
    "accessToken": "<new jwt>",
    "refreshToken": "<new opaque refresh token>"
  }
}
```

### POST /api/v1/auth/logout

Request body:

```json
{
  "refreshToken": "<opaque refresh token>"
}
```

The API returns a generic success response even if the token is already invalid, which avoids leaking session state.

## Protected endpoints

### GET /api/v1/auth/me

Requires `Authorization: Bearer <accessToken>`.

### POST /api/v1/auth/logout-all

Requires `Authorization: Bearer <accessToken>`.

### GET /api/v1/users/me

Requires `Authorization: Bearer <accessToken>`.

### GET /api/v1/users/

Requires `Authorization: Bearer <accessToken>`.

## Postman workflow

1. Start the backend with the env vars loaded.
2. Register a new user with `POST /api/v1/auth/register`.
3. Log in with `POST /api/v1/auth/login`.
4. Copy the `accessToken` and store it in an environment variable named `accessToken`.
5. Set a request header:
   - `Authorization: Bearer {{accessToken}}`
6. Call `GET /api/v1/auth/me` and any other protected route.
7. When the access token expires, call `POST /api/v1/auth/refresh` with the current refresh token.
8. Replace the saved `accessToken` with the new value returned by the refresh call.
9. Call `POST /api/v1/auth/logout` to revoke the current refresh token.
10. Call `POST /api/v1/auth/logout-all` to revoke all refresh-token sessions for the authenticated user.

## Prisma migration commands

From the backend folder:

```bash
npx prisma generate
npx prisma migrate dev --name secure_jwt_auth --create-only
```

To apply a migration on a local/dev database only:

```bash
npx prisma migrate dev --name secure_jwt_auth
```

Do not run destructive migration commands against a shared or production PostgreSQL database without a reviewed deployment plan.

## Security notes

- Passwords are hashed with Argon2id before storage.
- Refresh tokens are stored only as SHA-256 hashes, never as plaintext tokens.
- Access tokens are signed with HS256 and validated on every protected request.
- Refresh tokens are rotated atomically and replayed tokens revoke the entire family of sessions for that user.
- The server never exposes the JWT signing secrets to the client or browser.
