BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS destinations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at TIMESTAMPTZ,

    UNIQUE (id, user_id)
);

CREATE TABLE IF NOT EXISTS deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    destination_id UUID NOT NULL,
    payload JSONB NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'processing',
            'retrying',
            'delivered',
            'failed'
        )),
    replay_of UUID REFERENCES deliveries(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    FOREIGN KEY (destination_id, user_id)
        REFERENCES destinations(id, user_id)
);

CREATE TABLE IF NOT EXISTS delivery_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    delivery_id UUID NOT NULL REFERENCES deliveries(id),
    attempt_number INTEGER NOT NULL
        CHECK (attempt_number > 0),
    http_status INTEGER,
    response_body TEXT,
    error TEXT,
    duration_ms INTEGER NOT NULL
        CHECK (duration_ms >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (delivery_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_destinations_user
    ON destinations(user_id);

CREATE INDEX IF NOT EXISTS idx_deliveries_user
    ON deliveries(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_deliveries_destination
    ON deliveries(destination_id);

COMMIT;