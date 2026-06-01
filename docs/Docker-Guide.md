Docker Management Guide for Deep Horizon Game
This document outlines the Docker setup for the PostgreSQL database used in the Deep Horizon Game project. It covers the configuration, lifecycle management, and troubleshooting steps.

1. Configuration
docker-compose.yml
Located in the project root. This file defines the PostgreSQL 16 service with a fixed volume name to avoid prefix conflicts.

# docker-compose.yml
version: '3.8'

services:
  postgres:
    image: postgres:16
    container_name: kancolle-postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: kancolle_game
    ports:
      - "5432:5432"
    volumes:
      - deephorizongame_postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d kancolle_game"]
      interval: 5s
      timeout: 5s
      retries: 10

volumes:
  # The 'name' key forces the exact volume name on the host
  deephorizongame_postgres_data:
    name: deephorizongame_postgres_data


.env
 (in apps/server/)
Ensure your application environment variables match the Docker setup.

DATABASE_URL=postgres://postgres:postgres@localhost:5432/kancolle_game
SESSION_SECRET=dev-session-secret
APP_TIMEZONE=UTC
DAILY_RESET_HOUR_UTC=0
PORT=3001
HOST=127.0.0.1

2. Lifecycle Commands
Start the Database
Starts the container in the background. If the volume doesn't exist, it creates it.
docker-compose up -d

Stop the Database
Stops the container but keeps the data.
docker-compose down

Stop and Delete Data (Fresh Start)
Stops the container and deletes the database volume. Use this to reset the database to a clean state.
docker-compose down -v

Restart the Database
Stops and starts the container. Data is preserved.
docker-compose restart

3. Volume Management
List Volumes
Check if the volume exists and its name.
docker volume ls

Inspect Volume Details
Get details about the volume (driver, mountpoint, etc.).
docker volume inspect deephorizongame_postgres_data

Delete a Volume
Warning: This permanently deletes all data in the volume.
docker volume rm deephorizongame_postgres_data

Rename a Volume
Docker does not support renaming volumes directly. To "rename" a volume:
Create a new volume with the desired name.
Copy data from the old volume to the new one.
Delete the old volume.
Example: Rename old_volume to new_volume
Create new volume:
docker volume create new_volume

Copy data:
docker run --rm -v old_volume:/source -v new_volume:/backup alpine cp -a /source/. /backup/

Delete old volume:
docker volume rm old_volume
Update docker-compose.yml: Update the volume name in the volumes section and the name key in the top-level volumes definition.

4. Database Operations
Connect to the Database
Use psql to interact with the database.
docker exec -it kancolle-postgres psql -U postgres -d kancolle_game

Check Database Health
Verify the database is ready and accepting connections.
docker exec kancolle-postgres pg_isready -U postgres -d kancolle_game

View Database Logs
Check for errors or initialization messages.
docker-compose logs postgres

5. Application Integration
Run Drizzle Migrations
After starting the database, run migrations to create tables.
cd apps/server
npx drizzle-kit migrate

Seed the Database
Populate the database with initial data.
cd apps/server
npm run seed

6. Troubleshooting
Connection Refused
If your application cannot connect to the database:

Ensure the container is running: docker-compose ps
Check if the port is mapped: docker-compose ps should show 0.0.0.0:5432->5432/tcp
Verify the database is healthy: docker exec kancolle-postgres pg_isready -U postgres -d kancolle_game
Volume Name Conflict
If you see a volume name with a prefix (e.g., projectname_deephorizongame_postgres_data), it means the name key in the volumes section is missing or incorrect. Ensure your docker-compose.yml has:

volumes:
  deephorizongame_postgres_data:
    name: deephorizongame_postgres_data

Data Loss
If you accidentally deleted the volume, you will need to re-run migrations and seeds:
docker-compose up -d
cd apps/server
npx drizzle-kit migrate
npm run seed

7. Quick Reference
Action	Command
Start DB	docker-compose up -d
Stop DB	docker-compose down
Reset DB	docker-compose down -v
Check Status	docker-compose ps
View Logs	docker-compose logs postgres
Connect to DB	docker exec -it kancolle-postgres psql -U postgres -d kancolle_game
List Volumes	docker volume ls
Delete Volume	docker volume rm deephorizongame_postgres_data