# CertVerify — Independent Certificate Verification Platform

**CertVerify** is a full-stack educational certificate verification web application built with **React + Vite**, **Tailwind CSS**, **Node.js + Express**, and **MySQL**. It allows visitors, employers, and institutions to verify certificates using unique credential IDs, inspect verified credential metadata, download or print official verification summaries as PDFs, and manage issued certificates through a protected administrator dashboard.

> **Educational Project Notice:** CertVerify is an independent educational project using original branding, layout, and fictional demonstration records. It is not affiliated with or endorsed by Coursera or any third-party online learning provider.

---

## Features

- **Public Verification Portal**
  - Clean landing page with instant credential ID lookup (`Verify Your Certificate`) and **AI Certificate Document Scanner** (upload a PDF/PNG/JPEG/WebP certificate).
  - Shareable direct verification URLs (e.g., `http://localhost:5173/verify/CV-2026-00101`).
  - **Gemini AI Authenticity & Tamper Audit** (`gemini-3.8-flash`): extracts credential metadata from uploaded certificate files via the Gemini Interactions API + structured JSON output and cross-checks every field against the MySQL registry to flag discrepancies or potential tampering.
  - Clear **"Certificate Verified"** badge with recipient name, course/certificate title, issuing organization, completion date, skills, description, and live verification timestamp.
  - One-click **PDF Verification Report download** (`jsPDF` with multi-page pagination) and **print-ready view** (`@media print`).
  - Helpful **"Certificate Not Found"** state with an action to try another credential ID.
- **Protected Administrator Dashboard**
  - JWT-authenticated login (`HS256` with `jti` token revocation on logout) backed by `bcryptjs` password hashing.
  - Real-time registry statistics (total certificates, organizations, verification check counts, match rate, and recent verification lookups).
  - Search and filter certificates by credential ID, recipient, course, organization, or skills (with wildcard-safe SQL LIKE queries).
  - Create, edit, and delete certificates with client and server-side validation (`express-validator`).
  - Automatic collision-checked unique Credential ID generator (`CV-YYYY-XXXXX`).
- **Security & Architecture**
  - Parameterized MySQL queries (`mysql2`) to prevent SQL injection.
  - Password hashing with `bcryptjs` (salt rounds: 12).
  - Explicit JWT algorithm enforcement (`HS256`) and MySQL-backed token revocation on logout (`revoked_tokens`).
  - HTTP security headers (`helmet`), strict CORS origin validation, and route-level rate limiting (`express-rate-limit`).
  - Environment-based configuration (`.env`)—no hardcoded secrets, default passwords, or database credentials in code or frontend bundles.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, React Router DOM, Tailwind CSS, Lucide Icons, jsPDF |
| **Backend** | Node.js, Express, `@google/genai` (Gemini API), `multer`, `express-validator`, `bcryptjs`, `jsonwebtoken`, `helmet`, `cors`, `express-rate-limit` |
| **Database** | MySQL 8.0+ (`mysql2/promise` connection pool) |

---

## Folder Structure

```text
certverify/
├── .env.example
├── .gitignore
├── README.md
├── SETUP.md
├── database/
│   ├── schema.sql
│   └── seed.sql
├── server/
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── app.js
│       ├── server.js
│       ├── config/
│       │   ├── db.js
│       │   └── env.js
│       ├── controllers/
│       │   ├── authController.js
│       │   ├── certificateController.js
│       │   └── statisticsController.js
│       ├── middleware/
│       │   ├── authMiddleware.js
│       │   ├── errorHandler.js
│       │   └── validateRequest.js
│       ├── routes/
│       │   ├── authRoutes.js
│       │   ├── certificateRoutes.js
│       │   └── statisticsRoutes.js
│       ├── scripts/
│       │   └── initDb.js
│       ├── utils/
│       │   ├── generateCredentialId.js
│       │   └── seedAdmin.js
│       └── validators/
│           ├── authValidator.js
│           └── certificateValidator.js
└── client/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        ├── main.jsx
        ├── context/AuthContext.jsx
        ├── services/api.js
        ├── utils/pdfGenerator.js
        ├── components/
        │   ├── admin/
        │   ├── common/
        │   ├── layout/
        │   └── verification/
        └── pages/
```

---

## Installation & Configuration

### 1. Prerequisites
- **Node.js** v20+ (LTS) and **npm**
- **MySQL Server** 8.0+

### 2. Environment Configuration
Copy `.env.example` to `server/.env` and configure your own secure credentials:

```bash
cp .env.example server/.env
```

Required variables in `server/.env`:
- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=certverify_db`
- `JWT_SECRET` (minimum 32 random characters; placeholder values are rejected)
- `FRONTEND_URL=http://localhost:5173`
- `ADMIN_USERNAME` (at least 4 characters; default `"admin"` is disallowed)
- `ADMIN_EMAIL`, `ADMIN_FULL_NAME`
- `ADMIN_PASSWORD` (minimum 12 characters containing uppercase, lowercase, number, and symbol)

Optional variables in `server/.env` (for AI Document Scanner):
- `GEMINI_API_KEY` (Google AI Studio API key; kept strictly server-side)
- `GEMINI_MODEL=gemini-3.8-flash`

### 3. Install Dependencies

```bash
# Backend dependencies
cd server
npm install

# Frontend dependencies
cd ../client
npm install
```

### 4. MySQL Setup & Seeding

Run the automated database initializer from `server/` (it creates `certverify_db`, applies `database/schema.sql`, seeds fictional demonstration certificates from `database/seed.sql`, and creates the bcrypt-hashed admin user from your `server/.env`):

```bash
cd server
npm run db:init
```

*(See [`SETUP.md`](./SETUP.md) for manual `mysql` CLI commands and standalone MySQL configuration.)*

---

## Running the Application

Start both servers in separate terminals:

### Start Backend API (`http://localhost:5000`)
```bash
cd server
npm run dev
```

### Start Frontend (`http://localhost:5173`)
```bash
cd client
npm run dev
```

Vite automatically proxies `/api/*` requests to `http://127.0.0.1:5000`.

---

## Administrator Access & Sample Certificates

### Administrator Sign In (`/admin/login`)
Log in using the `ADMIN_USERNAME` (or `ADMIN_EMAIL`) and `ADMIN_PASSWORD` you configured in `server/.env` prior to running `npm run db:init` or `npm run db:seed-admin`. No default or hardcoded credentials exist in the codebase.

### Sample Demonstration Certificates
All pre-seeded records represent fictional learners and organizations marked as **Demonstration Data**:
- `http://localhost:5173/verify/CV-2026-00101` — Aarav Kulkarni (*Full-Stack Web Engineering Certificate*)
- `http://localhost:5173/verify/CV-2026-00102` — Elena Vance (*Applied Cloud Architecture & DevOps*)
- `http://localhost:5173/verify/CV-2026-00103` — Mateo Silva (*Data Analytics & Statistical Modeling*)
- `http://localhost:5173/verify/CV-2026-00104` — Nadia Okafor (*UI/UX Systems & Accessibility Design*)
- `http://localhost:5173/verify/CV-2026-00105` — Liam Takahashi (*Applied Cybersecurity Fundamentals*)
- `http://localhost:5173/verify/CV-2026-00106` — Sofia Lindqvist (*Enterprise SQL & Database Performance*)

---

## REST API Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Server & MySQL connectivity check |
| `POST` | `/api/auth/login` | Public | Authenticate admin and issue signed JWT |
| `POST` | `/api/auth/logout` | Admin JWT | Revoke active JWT session in `revoked_tokens` |
| `GET` | `/api/auth/me` | Admin JWT | Return authenticated admin profile |
| `GET` | `/api/certificates/generate-id` | Admin JWT | Generate collision-checked `CV-YYYY-XXXXX` ID |
| `GET` | `/api/certificates/ai-status` | Public | Check whether Gemini AI document scanning is configured |
| `POST` | `/api/certificates/verify-document` | Public | Scan certificate PDF/image with Gemini AI & audit against MySQL |
| `GET` | `/api/certificates/:credentialId` | Public | Verify credential ID & log lookup |
| `GET` | `/api/certificates` | Admin JWT | List/search certificates (`?search=&page=&limit=`) |
| `POST` | `/api/certificates` | Admin JWT | Create a new certificate |
| `PUT` | `/api/certificates/:id` | Admin JWT | Update an existing certificate |
| `DELETE` | `/api/certificates/:id` | Admin JWT | Delete a certificate |
| `GET` | `/api/statistics` | Admin JWT | Aggregate certificate & verification metrics |

---

## How Certificate Verification Works

1. **Issuance:** An authenticated administrator adds a certificate (or auto-generates a unique `CV-YYYY-XXXXX` credential ID). The backend enforces uniqueness via a `UNIQUE` MySQL index on `certificates.credential_id` and stores the canonical `verification_url`.
2. **Lookup:** A visitor enters the credential ID on `/` or visits `/verify/:credentialId`. The frontend trims/normalizes the input and calls `GET /api/certificates/:credentialId`.
3. **Database Validation & Logging:** The server executes a parameterized SQL query against `certverify_db.certificates`, records the lookup result (`verified` or `not_found`) in `verification_logs`, and returns either the verified certificate details with a UTC verification timestamp (`200 OK`) or a clean not-found payload (`404 Not Found`).
4. **Report Export:** On a verified record, users can inspect all credential details, copy the credential ID or verification URL, print a clean report, or generate a formatted PDF verification summary.
