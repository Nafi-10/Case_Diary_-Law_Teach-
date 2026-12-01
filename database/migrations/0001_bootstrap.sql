-- Run in a dedicated database using an administrator with CREATEROLE.
-- The runner owns the transaction; no runtime login receives the owner role.
DO $$
DECLARE r text;
BEGIN
  IF current_setting('server_version_num')::integer < 170000 THEN
    RAISE EXCEPTION 'Case Diary requires PostgreSQL 17 or newer';
  END IF;
  FOREACH r IN ARRAY ARRAY['case_diary_owner','case_diary_app','case_diary_service'] LOOP
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS', r);
    END IF;
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = r AND
       (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)) THEN
      RAISE EXCEPTION 'Existing role % has unsafe attributes', r;
    END IF;
  END LOOP;
  IF pg_has_role('case_diary_app','case_diary_owner','MEMBER') OR
     pg_has_role('case_diary_app','case_diary_service','MEMBER') OR
     pg_has_role('case_diary_service','case_diary_owner','MEMBER') OR
     pg_has_role('case_diary_service','case_diary_app','MEMBER') THEN
    RAISE EXCEPTION 'Runtime roles must not inherit privileged roles';
  END IF;
  EXECUTE format('GRANT case_diary_owner TO %I', current_user);
END $$;

REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA app AUTHORIZATION case_diary_owner;
CREATE SCHEMA private AUTHORIZATION case_diary_owner;
CREATE SCHEMA extensions AUTHORIZATION case_diary_owner;
CREATE EXTENSION pg_trgm WITH SCHEMA extensions;

SET LOCAL ROLE case_diary_owner;
REVOKE ALL ON SCHEMA app, private, extensions FROM PUBLIC;
GRANT USAGE ON SCHEMA app, private, extensions TO case_diary_app, case_diary_service;
ALTER DEFAULT PRIVILEGES IN SCHEMA app REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA private REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA app REVOKE ALL ON TABLES FROM PUBLIC;

CREATE FUNCTION private.actor_id() RETURNS uuid
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
BEGIN
  RETURN nullif(current_setting('app.user_id', true), '')::uuid;
EXCEPTION WHEN invalid_text_representation THEN RETURN NULL;
END $$;

CREATE FUNCTION private.workspace_id() RETURNS uuid
LANGUAGE plpgsql STABLE SET search_path = pg_catalog AS $$
BEGIN
  RETURN nullif(current_setting('app.workspace_id', true), '')::uuid;
EXCEPTION WHEN invalid_text_representation THEN RETURN NULL;
END $$;

COMMENT ON FUNCTION private.actor_id() IS
'Trusted backend transaction-local identity; not authentication. Never expose database credentials to clients.';
GRANT EXECUTE ON FUNCTION private.actor_id(), private.workspace_id()
TO case_diary_app, case_diary_service;
