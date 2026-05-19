# Build stage
FROM node:22-alpine

WORKDIR /app

# Install dependencies first (better caching)
COPY package*.json ./
RUN npm install --legacy-peer-deps

# Copy code and build
COPY . .
RUN npm run build

EXPOSE 3000

# Run in production mode
CMD ["npm", "run", "start"]
