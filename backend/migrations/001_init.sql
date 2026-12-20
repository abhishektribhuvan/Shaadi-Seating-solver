-- Shaadi Seating Solver — PostgreSQL Initial Schema
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    event_date DATE,
    display_unit TEXT NOT NULL DEFAULT 'ft' CHECK (display_unit IN ('ft', 'm', 'cm')),
    global_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS venues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID UNIQUE NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Main Hall',
    width_cm DOUBLE PRECISION NOT NULL CHECK (width_cm > 0),
    length_cm DOUBLE PRECISION NOT NULL CHECK (length_cm > 0),
    grid_spacing_cm DOUBLE PRECISION NOT NULL DEFAULT 30.48,
    snap_enabled BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS venue_boundaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    boundary_type TEXT NOT NULL CHECK (boundary_type IN ('outer', 'usable', 'restricted', 'walkway')),
    label TEXT NOT NULL DEFAULT '',
    polygon_points JSONB NOT NULL,
    is_locked BOOLEAN NOT NULL DEFAULT false,
    is_hidden BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS venue_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    zone_type TEXT NOT NULL DEFAULT 'general',
    x_cm DOUBLE PRECISION NOT NULL DEFAULT 0,
    y_cm DOUBLE PRECISION NOT NULL DEFAULT 0,
    width_cm DOUBLE PRECISION NOT NULL DEFAULT 400,
    length_cm DOUBLE PRECISION NOT NULL DEFAULT 300,
    color TEXT NOT NULL DEFAULT '#eff6ff',
    is_locked BOOLEAN NOT NULL DEFAULT false,
    is_hidden BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS venue_objects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    object_type TEXT NOT NULL CHECK (object_type IN (
        'wall', 'pillar', 'entrance', 'exit', 'emergency_path',
        'stage', 'dance_floor', 'food_counter', 'buffet', 'washroom', 'decoration', 'furniture'
    )),
    name TEXT NOT NULL,
    x_cm DOUBLE PRECISION NOT NULL,
    y_cm DOUBLE PRECISION NOT NULL,
    width_cm DOUBLE PRECISION NOT NULL,
    length_cm DOUBLE PRECISION NOT NULL,
    rotation_deg DOUBLE PRECISION NOT NULL DEFAULT 0,
    shape TEXT NOT NULL DEFAULT 'rectangle' CHECK (shape IN ('rectangle', 'circle', 'polygon')),
    color TEXT NOT NULL DEFAULT '#cbd5e1',
    stroke_color TEXT NOT NULL DEFAULT '#475569',
    is_obstacle BOOLEAN NOT NULL DEFAULT true,
    is_locked BOOLEAN NOT NULL DEFAULT false,
    is_hidden BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS dining_tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    zone_id UUID REFERENCES venue_zones(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    shape TEXT NOT NULL CHECK (shape IN ('round', 'square', 'rectangle', 'oval', 'polygon')),
    x_cm DOUBLE PRECISION NOT NULL,
    y_cm DOUBLE PRECISION NOT NULL,
    width_cm DOUBLE PRECISION NOT NULL,
    length_cm DOUBLE PRECISION NOT NULL,
    rotation_deg DOUBLE PRECISION NOT NULL DEFAULT 0,
    capacity INTEGER NOT NULL CHECK (capacity > 0),
    chair_spacing_cm DOUBLE PRECISION NOT NULL DEFAULT 15.0,
    min_clearance_cm DOUBLE PRECISION NOT NULL DEFAULT 91.4,
    color TEXT NOT NULL DEFAULT '#ffffff',
    style_name TEXT NOT NULL DEFAULT 'classic',
    is_accessible BOOLEAN NOT NULL DEFAULT false,
    is_locked BOOLEAN NOT NULL DEFAULT false,
    is_hidden BOOLEAN NOT NULL DEFAULT false,
    custom_polygon JSONB
);

CREATE TABLE IF NOT EXISTS chairs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    table_id UUID REFERENCES dining_tables(id) ON DELETE CASCADE,
    venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
    chair_type TEXT NOT NULL DEFAULT 'standard' CHECK (chair_type IN (
        'standard', 'armchair', 'wheelchair', 'bench', 'sofa', 'custom'
    )),
    label TEXT NOT NULL DEFAULT '',
    x_cm DOUBLE PRECISION NOT NULL,
    y_cm DOUBLE PRECISION NOT NULL,
    width_cm DOUBLE PRECISION NOT NULL DEFAULT 45.0,
    length_cm DOUBLE PRECISION NOT NULL DEFAULT 45.0,
    rotation_deg DOUBLE PRECISION NOT NULL DEFAULT 0,
    color TEXT NOT NULL DEFAULT '#e2e8f0',
    is_accessible BOOLEAN NOT NULL DEFAULT false,
    is_locked BOOLEAN NOT NULL DEFAULT false,
    is_hidden BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS families (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    parent_family_id UUID REFERENCES families(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    side TEXT NOT NULL DEFAULT 'shared' CHECK (side IN ('bride', 'groom', 'shared')),
    priority INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS guest_groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    group_type TEXT NOT NULL DEFAULT 'social'
);

CREATE TABLE IF NOT EXISTS guests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    family_id UUID REFERENCES families(id) ON DELETE SET NULL,
    full_name TEXT NOT NULL,
    age_category TEXT NOT NULL DEFAULT 'adult' CHECK (age_category IN ('infant', 'child', 'teen', 'adult', 'elderly')),
    rsvp_status TEXT NOT NULL DEFAULT 'confirmed' CHECK (rsvp_status IN ('pending', 'confirmed', 'declined')),
    needs_wheelchair BOOLEAN NOT NULL DEFAULT false,
    needs_elderly_comfort BOOLEAN NOT NULL DEFAULT false,
    is_vip BOOLEAN NOT NULL DEFAULT false,
    preferred_zone_id UUID REFERENCES venue_zones(id) ON DELETE SET NULL,
    guardian_guest_id UUID REFERENCES guests(id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS guest_group_members (
    guest_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
    group_id UUID NOT NULL REFERENCES guest_groups(id) ON DELETE CASCADE,
    PRIMARY KEY (guest_id, group_id)
);

CREATE TABLE IF NOT EXISTS guest_relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    source_type TEXT NOT NULL CHECK (source_type IN ('guest', 'family', 'group')),
    source_id UUID NOT NULL,
    target_type TEXT NOT NULL CHECK (target_type IN ('guest', 'family', 'group')),
    target_id UUID NOT NULL,
    rel_type TEXT NOT NULL CHECK (rel_type IN (
        'must_sit_together', 'prefer_together', 'must_nearby_tables',
        'prefer_nearby_tables', 'must_separate', 'must_not_share_table', 'none'
    )),
    is_hard_constraint BOOLEAN NOT NULL DEFAULT true,
    weight DOUBLE PRECISION NOT NULL DEFAULT 1.0
);

CREATE TABLE IF NOT EXISTS seating_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT false,
    satisfaction_score DOUBLE PRECISION NOT NULL DEFAULT 0,
    diagnostics JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS seating_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES seating_plans(id) ON DELETE CASCADE,
    guest_id UUID NOT NULL REFERENCES guests(id) ON DELETE CASCADE,
    chair_id UUID NOT NULL REFERENCES chairs(id) ON DELETE CASCADE,
    table_id UUID NOT NULL REFERENCES dining_tables(id) ON DELETE CASCADE,
    is_locked BOOLEAN NOT NULL DEFAULT false,
    UNIQUE (plan_id, guest_id),
    UNIQUE (plan_id, chair_id)
);

CREATE TABLE IF NOT EXISTS object_presets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    preset_type TEXT NOT NULL CHECK (preset_type IN ('table', 'chair', 'furniture')),
    name TEXT NOT NULL,
    config JSONB NOT NULL,
    is_system BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS layout_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    version_name TEXT NOT NULL,
    snapshot JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tables_venue ON dining_tables(venue_id);
CREATE INDEX IF NOT EXISTS idx_chairs_table ON chairs(table_id);
CREATE INDEX IF NOT EXISTS idx_guests_event ON guests(event_id);
CREATE INDEX IF NOT EXISTS idx_assignments_plan ON seating_assignments(plan_id);
