# CertVerify Setup & MySQL Guide

Follow these steps to configure MySQL securely, initialize `certverify_db`, and run **CertVerify** from a clean environment.

---

## 1. MySQL Server Configuration

### Option A: Using an Existing MySQL Server / Windows Service
1. Ensure MySQL 8.0+ is running on `127.0.0.1:3306`.
2. Ensure your MySQL user (`root` or a dedicated application user) has a strong password set.
3. Put those credentials into `server/.env`.

### Option B: Initializing & Running Standalone Local MySQL
If MySQL binaries are installed without an active Windows service:

1. Initialize a data directory (run once):
   ```powershell
   New-Item -ItemType Directory -Force -Path ".\mysql-data"
   mysqld --initialize-insecure --datadir=".\mysql-data" --console
   ```
2. Start MySQL in a terminal window:
   ```powershell
   mysqld --datadir=".\mysql-data" --bind-address=127.0.0.1 --port=3306 --console
   ```
3. Immediately set a strong password on `root@localhost` (replace `<strong_mysql_password>`):
   ```powershell
   mysql -h 127.0.0.1 -u root -e "ALTER USER 'root'@'localhost' IDENTIFIED BY '<strong_mysql_password>'; FLUSH PRIVILEGES;"
   ```

---

## 2. Create Environment File

Copy `.env.example` into `server/.env`:

```powershell
Copy-Item .env.example server\.env
```

Edit `server\.env` and fill in your real values (placeholders are rejected by the server):
- `DB_HOST=127.0.0.1`
- `DB_PORT=3306`
- `DB_USER=root`
- `DB_PASSWORD=<your_mysql_password>`
- `DB_NAME=certverify_db`
- `JWT_SECRET=<cryptographically_random_secret_min_32_chars>`
- `ADMIN_USERNAME=<custom_admin_username_min_4_chars_not_admin>`
- `ADMIN_EMAIL=<your_admin_email>`
- `ADMIN_PASSWORD=<strong_password_min_12_chars_upper_lower_digit_symbol>`
- `ADMIN_FULL_NAME=<administrator_display_name>`

---

## 3. Initialize Schema & Seed Data

### Automated Setup (Recommended)
This runs `database/schema.sql`, imports the 6 fictional demonstration certificates from `database/seed.sql`, and creates your bcrypt-hashed administrator account from `server/.env`:

```powershell
cd server
npm install
npm run db:init
```

### Manual SQL Import (Alternative)
If you prefer running SQL files directly with `mysql`:

```powershell
mysql -h 127.0.0.1 -u root -p < database/schema.sql
mysql -h 127.0.0.1 -u root -p < database/seed.sql
cd server
npm run db:seed-admin
```

---

## 4. Install & Run Frontend + Backend

### Quick One-Command Windows Launch (All 3 Services)
After dependencies are installed and `server/.env` + `db:init` are completed:
```powershell
powershell -ExecutionPolicy Bypass -File .\start-certverify.ps1
```

### Terminal 1 — Backend API
```powershell
cd server
npm install
npm run dev
```
Confirm health endpoint responds: `http://localhost:5000/api/health`

### Terminal 2 — Frontend (Vite + React)
```powershell
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 5. Production Frontend Build Check

```powershell
cd client
npm run build
```

---

## 6. Troubleshooting

- **`npm.ps1 cannot be loaded because running scripts is disabled` (Windows PowerShell):**
  Use `npm.cmd` instead of `npm`, or run commands from Command Prompt (`cmd.exe`).
- **`ECONNREFUSED 127.0.0.1:3306`:**
  MySQL Server is not running. Start your MySQL service or launch `mysqld` with your data directory.
- **`JWT_SECRET cannot use an example placeholder value` / `ADMIN_PASSWORD must be at least 12 characters...`:**
  Replace all example values in `server/.env` with strong generated secrets and passwords.
