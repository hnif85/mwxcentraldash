-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.activity_logs (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  actor_id uuid,
  module_id uuid,
  action text NOT NULL,
  target_table text,
  target_id uuid,
  payload jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT activity_logs_pkey PRIMARY KEY (id),
  CONSTRAINT activity_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.app_users(id),
  CONSTRAINT activity_logs_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id)
);
CREATE TABLE public.app_users (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  auth_user_id uuid UNIQUE,
  email text NOT NULL UNIQUE,
  full_name text,
  role USER-DEFINED NOT NULL DEFAULT 'admin_instansi'::user_role,
  organization_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT app_users_pkey PRIMARY KEY (id),
  CONSTRAINT app_users_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
);
CREATE TABLE public.crm_contacts (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  full_name text,
  email text NOT NULL UNIQUE,
  phone text,
  organization_id uuid,
  referral_code_id uuid,
  status USER-DEFINED NOT NULL DEFAULT 'pending'::contact_status,
  metadata jsonb DEFAULT '{}'::jsonb,
  last_validated_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT crm_contacts_pkey PRIMARY KEY (id),
  CONSTRAINT crm_contacts_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id),
  CONSTRAINT crm_contacts_referral_code_id_fkey FOREIGN KEY (referral_code_id) REFERENCES public.referral_codes(id)
);
CREATE TABLE public.crm_contacts_history (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  contact_id uuid NOT NULL,
  snapshot jsonb NOT NULL,
  change_note text,
  changed_by uuid,
  recorded_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT crm_contacts_history_pkey PRIMARY KEY (id),
  CONSTRAINT crm_contacts_history_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.crm_contacts(id),
  CONSTRAINT crm_contacts_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.app_users(id)
);
CREATE TABLE public.crm_email_validations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  contact_id uuid,
  email text NOT NULL,
  result USER-DEFINED NOT NULL DEFAULT 'unknown'::validation_result,
  error_message text,
  raw_response jsonb,
  validated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT crm_email_validations_pkey PRIMARY KEY (id),
  CONSTRAINT crm_email_validations_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.crm_contacts(id)
);
CREATE TABLE public.crm_export_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  requested_by uuid,
  module_id uuid NOT NULL,
  filters jsonb DEFAULT '{}'::jsonb,
  status USER-DEFINED NOT NULL DEFAULT 'queued'::export_status,
  file_url text,
  error_message text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  completed_at timestamp with time zone,
  CONSTRAINT crm_export_jobs_pkey PRIMARY KEY (id),
  CONSTRAINT crm_export_jobs_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES public.app_users(id),
  CONSTRAINT crm_export_jobs_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id)
);
CREATE TABLE public.crm_import_batches (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL,
  uploader_id uuid,
  source_file_name text,
  total_rows integer,
  processed_rows integer NOT NULL DEFAULT 0,
  status USER-DEFINED NOT NULL DEFAULT 'uploaded'::import_status,
  error_message text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  CONSTRAINT crm_import_batches_pkey PRIMARY KEY (id),
  CONSTRAINT crm_import_batches_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id),
  CONSTRAINT crm_import_batches_uploader_id_fkey FOREIGN KEY (uploader_id) REFERENCES public.app_users(id)
);
CREATE TABLE public.crm_import_rows (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL,
  row_number integer NOT NULL,
  payload jsonb NOT NULL,
  validation_status USER-DEFINED NOT NULL DEFAULT 'pending'::import_row_status,
  validation_errors ARRAY,
  contact_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT crm_import_rows_pkey PRIMARY KEY (id),
  CONSTRAINT crm_import_rows_batch_id_fkey FOREIGN KEY (batch_id) REFERENCES public.crm_import_batches(id),
  CONSTRAINT crm_import_rows_contact_id_fkey FOREIGN KEY (contact_id) REFERENCES public.crm_contacts(id)
);

-- Segment history to track S1-S5 transitions (for campaigns/retention)
CREATE TABLE public.customer_segments_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_guid uuid NOT NULL,
  segment text NOT NULL, -- expected values: s1, s2, s3, s4, s5
  entered_at timestamp with time zone NOT NULL DEFAULT now(),
  note jsonb
);

-- Latest segment snapshot per customer
CREATE VIEW public.customer_segments_latest AS
SELECT DISTINCT ON (customer_guid)
  customer_guid,
  segment,
  entered_at AS segment_changed_at
FROM public.customer_segments_history
ORDER BY customer_guid, entered_at DESC;
CREATE TABLE public.customers (
  guid uuid NOT NULL,
  username text,
  full_name text,
  gender text,
  birth_date timestamp without time zone,
  identity_number text,
  identity_img text,
  country_id text,
  country text,
  city_id text,
  city text,
  referal_code text,
  is_free_trial_use boolean,
  status text,
  created_at timestamp without time zone,
  created_by_guid text,
  created_by_name text,
  updated_at timestamp without time zone,
  updated_by text,
  raw_payload jsonb,
  CONSTRAINT customers_pkey PRIMARY KEY (guid)
);
CREATE TABLE public.module_feature_access (
  module_feature_id uuid NOT NULL,
  role USER-DEFINED NOT NULL,
  organization_id uuid NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  data_scope USER-DEFINED NOT NULL DEFAULT 'all_data'::module_data_scope,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  created_by uuid,
  CONSTRAINT module_feature_access_pkey PRIMARY KEY (module_feature_id, role, organization_id),
  CONSTRAINT module_feature_access_module_feature_id_fkey FOREIGN KEY (module_feature_id) REFERENCES public.module_features(id),
  CONSTRAINT module_feature_access_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id),
  CONSTRAINT module_feature_access_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.app_users(id)
);
CREATE TABLE public.module_features (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  module_id uuid NOT NULL,
  feature_key text NOT NULL,
  name text NOT NULL,
  description text,
  is_default boolean NOT NULL DEFAULT false,
  CONSTRAINT module_features_pkey PRIMARY KEY (id),
  CONSTRAINT module_features_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id)
);
CREATE TABLE public.module_state_history (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  module_id uuid NOT NULL,
  is_active boolean NOT NULL,
  data_scope USER-DEFINED NOT NULL DEFAULT 'all_data'::module_data_scope,
  note text,
  changed_by uuid,
  changed_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT module_state_history_pkey PRIMARY KEY (id),
  CONSTRAINT module_state_history_module_id_fkey FOREIGN KEY (module_id) REFERENCES public.modules(id),
  CONSTRAINT module_state_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.app_users(id)
);
CREATE TABLE public.modules (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT modules_pkey PRIMARY KEY (id)
);
CREATE TABLE public.organizations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text UNIQUE,
  default_referral_code text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT organizations_pkey PRIMARY KEY (id)
);
CREATE TABLE public.referral_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  organization_id uuid NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT referral_codes_pkey PRIMARY KEY (id),
  CONSTRAINT referral_codes_organization_id_fkey FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
);
CREATE TABLE public.subscriptions (
  subscribe_id text NOT NULL,
  parent_guid uuid,
  product_id text,
  product_name text,
  status text,
  expired_at timestamp without time zone,
  transaction_id text,
  CONSTRAINT subscriptions_pkey PRIMARY KEY (subscribe_id),
  CONSTRAINT subscriptions_parent_guid_fkey FOREIGN KEY (parent_guid) REFERENCES public.customers(guid)
);

-- Modul 0 Dashboard: current snapshots
CREATE TABLE public.customers_current (
  guid uuid PRIMARY KEY,
  username text,
  full_name text,
  email text,
  referal_code text,
  status text,
  is_email_verified boolean,
  is_free_trial_use boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  raw_payload jsonb DEFAULT '{}'::jsonb,
  synced_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.customers_history (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  customer_guid uuid NOT NULL REFERENCES public.customers_current(guid) ON DELETE CASCADE,
  snapshot jsonb NOT NULL,
  change_note text,
  changed_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.subscriptions_current (
  subscribe_id text PRIMARY KEY,
  customer_guid uuid REFERENCES public.customers_current(guid) ON DELETE CASCADE,
  product_id text,
  product_name text,
  status text,
  expired_at timestamp with time zone,
  transaction_id text,
  synced_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.subscriptions_history (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  subscribe_id text,
  customer_guid uuid,
  snapshot jsonb NOT NULL,
  change_note text,
  changed_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.sync_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  finished_at timestamp with time zone,
  status text CHECK (status IN ('running','success','warning','failed')),
  duration_ms integer,
  note text,
  total_customers integer,
  total_subscriptions integer
);

-- Event management (PRD: events and registrations)
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  mode text CHECK (mode IN ('online','offline')) NOT NULL,
  start_at timestamp with time zone NOT NULL,
  end_at timestamp with time zone NOT NULL,
  location text,
  online_link text,
  status text CHECK (status IN ('draft','published','archived')) NOT NULL DEFAULT 'draft',
  quota integer,
  slug text UNIQUE NOT NULL,
  banner_url text,
  organization_id uuid REFERENCES public.organizations(id),
  created_by uuid REFERENCES public.app_users(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE TABLE public.event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  customer_guid uuid REFERENCES public.customers_current(guid),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  address text,
  business_name text,
  national_id text,
  status text CHECK (status IN ('registered','waitlist','canceled','attended')) NOT NULL DEFAULT 'registered',
  source text CHECK (source IN ('public_form','manual')) NOT NULL DEFAULT 'public_form',
  registered_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (event_id, email)
);

-- Optional attendance table for future check-in flows.
CREATE TABLE public.event_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL REFERENCES public.event_registrations(id) ON DELETE CASCADE,
  check_in_at timestamp with time zone NOT NULL DEFAULT now(),
  method text CHECK (method IN ('qr','manual')) DEFAULT 'manual',
  note text
);
