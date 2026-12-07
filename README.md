# Common Ground — MongoDB working version (local fictional-data demo)

This is your uploaded **LittleBigPlanet-inspired draggable map**, with MongoDB CRUD added. The browser no longer has hardcoded sample people. A saved participant appears only when a record exists in MongoDB.

## How the data moves

Form in `public/index.html` → `public/app.js` uses `fetch()` → `server.js` API route → `models/Profile.js` (Mongoose schema) → MongoDB Atlas. `GET /api/profiles` returns records to the browser for the map and matches.

## Step 1 — where the connection string goes

1. Open the extracted **common-ground-mongodb-ready** folder in VS Code.
2. Find `.env.example` beside `server.js` (NOT inside `public`). Make a copy named `.env`.
3. In `.env`, find this exact line (it includes placeholders, NOT a real password):

   `MONGODB_URI=mongodb+srv://ruqaiyahbaqir_db_user:<db_password>@foods.v7afbwq.mongodb.net/commonground`

4. Replace **only** `<db_password>` with your actual **database user** password. Remove angle brackets. If your password contains URL-reserved characters like @, #, /, ?, or :, it must be URL-encoded first. Leave the rest of the address and `/commonground` intact.
5. Save `.env` with Ctrl+S. **Never send it in chat, place it in public, or push it to GitHub.**

If you already have a private `.env`, you can copy its `MONGODB_URI` line into the `.env` for THIS project instead. Make sure it names your correct **foods** cluster and ends in `/commonground`.

## Step 2 — install / run

In VS Code Terminal (PowerShell), inside this new project folder:

```
npm.cmd install
npm.cmd run check
npm.cmd start
```

Open **http://127.0.0.1:3000** — not `index.html` directly and NOT `npx serve`. Those bypass the API, so they cannot save to MongoDB.

Check **http://127.0.0.1:3000/api/health**: `{ "ok": true, "database": "connected" }` means the backend connected to Atlas.

## Step 3 — demonstrate CRUD for the rubric

- **Create**: My Profile → enter fictional name and three different foods → Join the Map. This uses POST.
- **Read**: refresh browser; data comes back from MongoDB through GET. Other saved fictional users appear in map and Matches.
- **Update**: change a food → Update my profile. This uses PUT.
- **Delete**: Delete my entry. This uses DELETE.
- **Inspect database**: MongoDB Atlas → Data Explorer → database `commonground` → collection `profiles`. It appears after first save.

Other profiles can be created for testing in a separate browser or private window (different localStorage ID), but **use only fictional identities and food preferences**.

## Important scope and security limit

**This is for local development with fictional data only.** Authentication (Clerk) is NOT connected. The browser ID is not secure; a malicious person could modify/delete another record if they knew the ID. The server therefore listens on `127.0.0.1` only. Do **not** deploy this open API or invite real users until identity verification and ownership enforcement are added. You can document this limitation in your academic reflection.

## Which file does what?

- `.env`: **private** Atlas connection string (you supply password on your computer).
- `server.js`: Express backend, four HTTP CRUD routes and database connection.
- `models/Profile.js`: Mongoose schema with required fields and validation.
- `public/index.html`: form, map and matches sections.
- `public/app.js`: form actions, `fetch`, matching algorithm, draggable map and profile cards.
- `public/style.css`: look and feel.

## Common errors

- `Set MONGODB_URI`: the `.env` file is missing or contains `<db_password>`.
- `bad auth`: wrong database USER password or username, or password needs URL encoding.
- `Server selection timed out`: check Atlas Network Access for your current IP and cluster availability.
- `Cannot load MongoDB profiles`: make sure you opened `127.0.0.1:3000` while `npm.cmd start` is running, not a file or `npx serve` preview.
