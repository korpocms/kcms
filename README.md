# KC Management System

## Local manual environment

The Docker Compose setup is for long-lived manual use. Its database and installation storage persist between sessions. Automated tests should use a separate disposable environment so they cannot affect manual work.

1. Copy `.env.example` to `.env`.
2. Run `docker compose up --build`.
3. Open the Vite app at [http://localhost:5173/app/](http://localhost:5173/app/). It proxies `/api` calls through Apache to PHP-FPM.
4. Open the built-asset version at [http://localhost:8080/app/](http://localhost:8080/app/) after running `docker compose exec frontend npm run build`.
5. The API and database connection check is available at [http://localhost:8080/api/health](http://localhost:8080/api/health).

By default the database is MariaDB 10.11. To use MySQL instead, set `DB_ENGINE=mysql` and `DB_IMAGE=mysql:8.0` in `.env`, then run `docker compose up --build`. The two engines use separate named database volumes. `docker compose down -v` removes the selected engine's database and the persistent installation storage, so use it only when you want to delete that local data.

Set `PHP_VERSION` in `.env` to select the local PHP image tag. The production package will contain PHP code and the built frontend assets; it will not require a Node.js process on the hosting provider.
