docker run --rm \
    -p 3000:3000 \
    -v "$(pwd)":/app \
    -w /app node:22-bookworm-slim \
    node ./dist/app.js