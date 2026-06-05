#!/bin/bash

# Wait for database to be ready
echo "Waiting for postgres..."

while ! nc -z ${DB_HOST:-db} 5432; do
  sleep 0.1
done

echo "PostgreSQL started"

python manage.py migrate
python manage.py collectstatic --no-input
python manage.py seed_data

exec "$@"
