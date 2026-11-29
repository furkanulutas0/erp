-- Butik Yönetim Sistemi — v1 şeması
-- İki defter: stok hareketleri (adet) ve finans hareketleri (para). Bakiyeler hareketlerden türetilir.
-- Her tabloda tenant_id + Row Level Security. Uygulama, tablo sahibi olmayan ${appRole} rolüyle bağlanır.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS uuid
    LANGUAGE sql STABLE AS
$$ SELECT nullif(current_setting('app.tenant_id', true), '')::uuid $$;

-- ---------------------------------------------------------------- tenant
CREATE TABLE tenants (
    id          uuid PRIMARY KEY,
    name        text        NOT NULL,
    phone       text,
    address     text,
    tax_office  text,
    tax_no      text,
    settings    jsonb       NOT NULL DEFAULT '{}'::jsonb,
    status      text        NOT NULL DEFAULT 'ACTIVE',
    onboarded   boolean     NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    version     int         NOT NULL DEFAULT 0
);

CREATE TABLE locations (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   uuid        NOT NULL REFERENCES tenants (id),
    name        text        NOT NULL,
    type        text        NOT NULL DEFAULT 'STORE',
    address     text,
    phone       text,
    created_at  timestamptz NOT NULL DEFAULT now(),
    version     int         NOT NULL DEFAULT 0
);

CREATE TABLE doc_sequences (
    tenant_id  uuid   NOT NULL REFERENCES tenants (id),
    key        text   NOT NULL,
    next_value bigint NOT NULL,
    PRIMARY KEY (tenant_id, key)
);

-- ---------------------------------------------------------------- identity
CREATE TABLE roles (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   uuid        NOT NULL REFERENCES tenants (id),
    code        text        NOT NULL,
    name        text        NOT NULL,
    permissions text        NOT NULL DEFAULT '',  -- virgülle ayrılmış yetki kodları
    system      boolean     NOT NULL DEFAULT false,
    created_at  timestamptz NOT NULL DEFAULT now(),
    version     int         NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, code)
);

CREATE TABLE users (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     uuid        NOT NULL REFERENCES tenants (id),
    email         text        NOT NULL UNIQUE,
    full_name     text        NOT NULL,
    password_hash text        NOT NULL,
    pin_hash      text,
    role_id       uuid        NOT NULL REFERENCES roles (id),
    location_id   uuid REFERENCES locations (id),
    active        boolean     NOT NULL DEFAULT true,
    last_login_at timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now(),
    created_by    uuid,
    version       int         NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------- catalog
CREATE TABLE catalog_terms (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id  uuid        NOT NULL REFERENCES tenants (id),
    kind       text        NOT NULL, -- CATEGORY | BRAND | SEASON | COLOR
    name       text        NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, kind, name)
);

CREATE TABLE size_sets (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id  uuid        NOT NULL REFERENCES tenants (id),
    name       text        NOT NULL,
    sizes      text        NOT NULL, -- virgülle ayrılmış
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, name)
);

CREATE TABLE products (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   uuid          NOT NULL REFERENCES tenants (id),
    model_code  text          NOT NULL,
    name        text          NOT NULL,
    category_id uuid REFERENCES catalog_terms (id),
    brand_id    uuid REFERENCES catalog_terms (id),
    season_id   uuid REFERENCES catalog_terms (id),
    vat_rate    numeric(5, 2) NOT NULL DEFAULT 10,
    description text,
    image_url   text,
    active      boolean       NOT NULL DEFAULT true,
    created_at  timestamptz   NOT NULL DEFAULT now(),
    created_by  uuid,
    version     int           NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, model_code)
);

CREATE TABLE variants (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      uuid           NOT NULL REFERENCES tenants (id),
    product_id     uuid           NOT NULL REFERENCES products (id),
    sku            text           NOT NULL,
    size           text,
    color          text,
    purchase_price numeric(18, 2) NOT NULL DEFAULT 0,
    sale_price     numeric(18, 2) NOT NULL DEFAULT 0,
    online_price   numeric(18, 2),
    avg_cost       numeric(18, 4) NOT NULL DEFAULT 0,
    min_stock      int            NOT NULL DEFAULT 0,
    active         boolean        NOT NULL DEFAULT true,
    created_at     timestamptz    NOT NULL DEFAULT now(),
    created_by     uuid,
    version        int            NOT NULL DEFAULT 0,
    UNIQUE (tenant_id, sku)
);
CREATE INDEX variants_product_idx ON variants (product_id);

CREATE TABLE barcodes (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id  uuid        NOT NULL REFERENCES tenants (id),
    variant_id uuid        NOT NULL REFERENCES variants (id),
    code       text        NOT NULL,
    type       text        NOT NULL DEFAULT 'MANUAL',
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code)
);

-- ---------------------------------------------------------------- inventory (stok defteri)
CREATE TABLE stock_movements (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   uuid           NOT NULL REFERENCES tenants (id),
    variant_id  uuid           NOT NULL REFERENCES variants (id),
    location_id uuid           NOT NULL REFERENCES locations (id),
    type        text           NOT NULL,
    qty         int            NOT NULL,
    unit_cost   numeric(18, 4) NOT NULL DEFAULT 0,
    source_type text,
    source_id   uuid,
    source_no   text,
    note        text,
    occurred_at timestamptz    NOT NULL DEFAULT now(),
    created_at  timestamptz    NOT NULL DEFAULT now(),
    created_by  uuid
);
CREATE INDEX stock_movements_variant_idx ON stock_movements (variant_id, occurred_at DESC);
CREATE INDEX stock_movements_tenant_time_idx ON stock_movements (tenant_id, occurred_at DESC);

CREATE TABLE stock_balances (
    tenant_id   uuid NOT NULL REFERENCES tenants (id),
    variant_id  uuid NOT NULL REFERENCES variants (id),
    location_id uuid NOT NULL REFERENCES locations (id),
    on_hand     int  NOT NULL DEFAULT 0,
    reserved    int  NOT NULL DEFAULT 0,
    PRIMARY KEY (variant_id, location_id)
);

CREATE TABLE stock_counts (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    uuid        NOT NULL REFERENCES tenants (id),
    no           text        NOT NULL,
    name         text        NOT NULL,
    scope        text        NOT NULL DEFAULT 'FULL', -- FULL | CATEGORY
    category_id  uuid REFERENCES catalog_terms (id),
    location_id  uuid        NOT NULL REFERENCES locations (id),
    status       text        NOT NULL DEFAULT 'OPEN', -- OPEN | SUBMITTED | APPROVED | CANCELLED
    created_at   timestamptz NOT NULL DEFAULT now(),
    created_by   uuid,
    submitted_at timestamptz,
    approved_at  timestamptz,
    approved_by  uuid,
    version      int         NOT NULL DEFAULT 0
);

CREATE TABLE stock_count_lines (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   uuid NOT NULL REFERENCES tenants (id),
    count_id    uuid NOT NULL REFERENCES stock_counts (id),
    variant_id  uuid NOT NULL REFERENCES variants (id),
    system_qty  int  NOT NULL,
    counted_qty int,
    UNIQUE (count_id, variant_id)
);

-- ---------------------------------------------------------------- finance (para defteri)
CREATE TABLE finance_accounts (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id         uuid          NOT NULL REFERENCES tenants (id),
    type              text          NOT NULL, -- CASH | BANK | POS | CREDIT_CARD
    name              text          NOT NULL,
    bank_name         text,
    iban              text,
    commission_rate   numeric(6, 3) NOT NULL DEFAULT 0,
    value_days        int           NOT NULL DEFAULT 0,
    linked_account_id uuid REFERENCES finance_accounts (id),
    active            boolean       NOT NULL DEFAULT true,
    created_at        timestamptz   NOT NULL DEFAULT now(),
    created_by        uuid,
    version           int           NOT NULL DEFAULT 0
);

CREATE TABLE finance_movements (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      uuid           NOT NULL REFERENCES tenants (id),
    account_id     uuid           NOT NULL REFERENCES finance_accounts (id),
    type           text           NOT NULL,
    amount         numeric(18, 2) NOT NULL,
    description    text,
    counterparty   text,
    value_date     date,
    source_type    text,
    source_id      uuid,
    source_no      text,
    transfer_group uuid,
    occurred_at    timestamptz    NOT NULL DEFAULT now(),
    created_at     timestamptz    NOT NULL DEFAULT now(),
    created_by     uuid
);
CREATE INDEX finance_movements_account_idx ON finance_movements (account_id, occurred_at DESC);

CREATE TABLE shifts (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       uuid           NOT NULL REFERENCES tenants (id),
    no              text           NOT NULL,
    location_id     uuid           NOT NULL REFERENCES locations (id),
    cash_account_id uuid           NOT NULL REFERENCES finance_accounts (id),
    user_id         uuid           NOT NULL REFERENCES users (id),
    opened_at       timestamptz    NOT NULL DEFAULT now(),
    opening_amount  numeric(18, 2) NOT NULL DEFAULT 0,
    closed_at       timestamptz,
    expected_cash   numeric(18, 2),
    counted_cash    numeric(18, 2),
    difference      numeric(18, 2),
    card_slips      jsonb,
    note            text,
    status          text           NOT NULL DEFAULT 'OPEN', -- OPEN | PENDING_APPROVAL | CLOSED
    approved_by     uuid,
    approved_at     timestamptz,
    version         int            NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX shifts_one_open_per_user ON shifts (user_id) WHERE status = 'OPEN';

-- ---------------------------------------------------------------- sales
CREATE TABLE sales (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      uuid           NOT NULL REFERENCES tenants (id),
    no             text           NOT NULL,
    client_uuid    uuid           NOT NULL,
    location_id    uuid           NOT NULL REFERENCES locations (id),
    shift_id       uuid REFERENCES shifts (id),
    user_id        uuid           NOT NULL REFERENCES users (id),
    channel        text           NOT NULL DEFAULT 'STORE',
    sold_at        timestamptz    NOT NULL DEFAULT now(),
    subtotal       numeric(18, 2) NOT NULL,
    discount_total numeric(18, 2) NOT NULL DEFAULT 0,
    total          numeric(18, 2) NOT NULL,
    vat_total      numeric(18, 2) NOT NULL DEFAULT 0,
    cost_total     numeric(18, 2) NOT NULL DEFAULT 0,
    commission     numeric(18, 2) NOT NULL DEFAULT 0,
    status         text           NOT NULL DEFAULT 'COMPLETED',
    document_no    text,
    approved_by    uuid,
    note           text,
    created_at     timestamptz    NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, client_uuid),
    UNIQUE (tenant_id, no)
);
CREATE INDEX sales_tenant_time_idx ON sales (tenant_id, sold_at DESC);

CREATE TABLE sale_lines (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     uuid           NOT NULL REFERENCES tenants (id),
    sale_id       uuid           NOT NULL REFERENCES sales (id),
    variant_id    uuid           NOT NULL REFERENCES variants (id),
    product_name  text           NOT NULL,
    variant_label text,
    sku           text,
    qty           int            NOT NULL,
    unit_price    numeric(18, 2) NOT NULL,
    discount      numeric(18, 2) NOT NULL DEFAULT 0,
    line_total    numeric(18, 2) NOT NULL,
    vat_rate      numeric(5, 2)  NOT NULL,
    unit_cost     numeric(18, 4) NOT NULL DEFAULT 0
);
CREATE INDEX sale_lines_sale_idx ON sale_lines (sale_id);

CREATE TABLE payments (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    uuid           NOT NULL REFERENCES tenants (id),
    sale_id      uuid           NOT NULL REFERENCES sales (id),
    method       text           NOT NULL, -- CASH | CARD | TRANSFER
    amount       numeric(18, 2) NOT NULL,
    tendered     numeric(18, 2),
    account_id   uuid           NOT NULL REFERENCES finance_accounts (id),
    installments int            NOT NULL DEFAULT 1,
    commission   numeric(18, 2) NOT NULL DEFAULT 0
);
CREATE INDEX payments_sale_idx ON payments (sale_id);

-- ---------------------------------------------------------------- audit
CREATE TABLE audit_log (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   uuid        NOT NULL REFERENCES tenants (id),
    user_id     uuid,
    user_name   text,
    action      text        NOT NULL,
    module      text        NOT NULL,
    entity      text        NOT NULL,
    entity_id   text,
    old_value   jsonb,
    new_value   jsonb,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_tenant_time_idx ON audit_log (tenant_id, created_at DESC);

-- ---------------------------------------------------------------- RLS
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON tenants
    USING (id = app_current_tenant()) WITH CHECK (id = app_current_tenant());

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['locations','doc_sequences','roles','users','catalog_terms','size_sets','products',
                             'variants','barcodes','stock_movements','stock_balances','stock_counts',
                             'stock_count_lines','finance_accounts','finance_movements','shifts','sales',
                             'sale_lines','payments','audit_log']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (tenant_id = app_current_tenant()) '
                       'WITH CHECK (tenant_id = app_current_tenant())', t);
    END LOOP;
END $$;

-- Giriş: kiracı henüz bilinmezken e-postayla kullanıcıyı bulur (yalnızca gerekli alanlar).
CREATE OR REPLACE FUNCTION auth_find_user(p_email text)
    RETURNS TABLE (id uuid, tenant_id uuid, password_hash text, active boolean)
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT u.id, u.tenant_id, u.password_hash, u.active FROM users u WHERE lower(u.email) = lower(p_email) $$;

CREATE OR REPLACE FUNCTION auth_email_exists(p_email text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT exists(SELECT 1 FROM users u WHERE lower(u.email) = lower(p_email)) $$;

-- Uygulama rolü: tablo sahibi değil, RLS'e tabi.
GRANT USAGE ON SCHEMA public TO ${appRole};
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${appRole};
REVOKE DELETE ON finance_movements, stock_movements, audit_log FROM ${appRole};
REVOKE UPDATE ON finance_movements, stock_movements, audit_log FROM ${appRole};
GRANT EXECUTE ON FUNCTION app_current_tenant(), auth_find_user(text), auth_email_exists(text) TO ${appRole};
