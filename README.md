# HookRelay – Reliable Webhook Delivery Platform

A webhook delivery platform built to reliably send events to external HTTP endpoints with asynchronous processing, automatic retries, delivery tracking, and manual replay.

**Live Demo:** https://hookrelay-frontend.onrender.com  
**Backend API:** https://hookrelay-api-jhsw.onrender.com

## Dashboard Preview

![HookRelay Dashboard - Overview](<dashboard 1.png>)

![HookRelay Dashboard - Deliveries](<dashboard 2.png>)

## Features

- **Authentication:** Secure user registration and login using JWT and bcrypt.
- **Destination Management:** Create, view, and manage webhook endpoints.
- **Asynchronous Delivery:** Process webhook events in the background using Redis and BullMQ.
- **Automatic Retries:** Retry failed deliveries up to five times using exponential backoff.
- **Delivery Tracking:** Monitor delivery status and inspect individual HTTP attempts, responses, and errors.
- **Manual Replay:** Replay failed deliveries by creating a new delivery linked to the original.
- **Security:** User-level access control, payload validation, request timeouts, and SSRF protection.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Node.js, Express.js, TypeScript |
| Database | PostgreSQL |
| Queue | Redis, BullMQ |
| Authentication | JWT, bcrypt |
| Deployment | Render |

## How It Works

1. A user registers and creates a webhook destination.
2. The user submits a JSON event to HookRelay.
3. The API stores the delivery in PostgreSQL and adds a job to BullMQ.
4. The background worker sends the event to the destination.
5. Failed requests are retried automatically with exponential backoff.
6. Delivery attempts and their results are recorded for inspection.
7. Failed deliveries can be manually replayed from the dashboard.

## Retry Behaviour

- Maximum attempts: 5
- Initial retry delay: 5 seconds
- Backoff strategy: Exponential
- Outbound request timeout: 10 seconds
- Captured response body: Up to 8 KB

## Running Locally

### Prerequisites

- Node.js
- PostgreSQL
- Redis
- npm

### 1. Clone the repository

```bash
git clone https://github.com/alokmishra7464/hookrelay.git
cd hookrelay
```

### 2. Start PostgreSQL and Redis

Configure your local PostgreSQL and Redis instances, or use the provided Docker Compose configuration.

```bash
docker compose up -d
```

### 3. Configure environment variables

Create the backend environment file using the example:

```bash
cd backend
cp .env.example .env
```

Update `.env` with your PostgreSQL connection details, Redis connection details, JWT secret, and other required settings.

### 4. Install dependencies and initialize the database

```bash
npm install
```

Apply the database schema:

```bash
psql "$DATABASE_URL" -f schema.sql
```

### 5. Build and start the backend

```bash
npm run build
npm start
```

### 6. Start the frontend

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Configure `VITE_API_URL` if your backend is running on a different origin.

## Architecture

```text
                React Dashboard
                       |
                       v
                Express API
                 /        \
                v          v
          PostgreSQL     Redis Queue
          (Persistent)       |
                             v
                       Background Worker
                             |
                             v
                     External Webhook
                             |
                             v
                    Delivery Attempt Logs
```

PostgreSQL stores users, destinations, deliveries, and attempt history. Redis and BullMQ handle asynchronous job processing, while the worker performs outbound HTTP requests and records their results.

## Security Considerations

- JWT-protected API endpoints.
- User-level ownership checks for resources.
- HTTPS-only webhook destinations.
- SSRF protection through destination validation and IP checks.
- Outbound request timeout and response-size limits.
- Payload size validation.

## Project Status

The MVP is implemented and deployed. The live application supports authentication, destination management, event submission, delivery monitoring, automatic retries, and manual replay.

## Author

**Alok Mishra**

- GitHub: https://github.com/alokmishra7464
