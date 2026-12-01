SET LOCAL ROLE case_diary_owner;

-- Retire the personal product without deleting, suspending or reclassifying its
-- tenants, case records or purchased plan versions. Recovery is an administrator
-- operation; ordinary application and worker roles cannot use retired tenants.
UPDATE app.plans SET active=false WHERE kind='personal';

CREATE FUNCTION private.product_kind_guard() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP='INSERT' AND NEW.kind<>'advocate' THEN
    RAISE EXCEPTION 'Only advocate workspaces and plans can be created' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND NEW.kind IS DISTINCT FROM OLD.kind THEN
    RAISE EXCEPTION 'Product kind is immutable; preserve original records' USING ERRCODE='23514';
  END IF;
  IF TG_TABLE_NAME='plans' THEN
    IF NEW.kind<>'advocate' AND NEW.active THEN
      RAISE EXCEPTION 'Personal plans are retired' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_product_kind BEFORE INSERT OR UPDATE ON app.workspaces
  FOR EACH ROW EXECUTE FUNCTION private.product_kind_guard();
CREATE TRIGGER a_product_kind BEFORE INSERT OR UPDATE ON app.plans
  FOR EACH ROW EXECUTE FUNCTION private.product_kind_guard();

CREATE FUNCTION private.supported_workspace(w uuid) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM app.workspaces WHERE id=w AND kind='advocate');
$$;
REVOKE ALL ON FUNCTION private.product_kind_guard(),private.supported_workspace(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.supported_workspace(uuid) TO case_diary_app,case_diary_service;

-- Restrictive policies supplement every existing permissive access rule.
-- Owner policies, forced RLS, grants and all historical foreign keys remain.
CREATE POLICY supported_product ON app.workspaces AS RESTRICTIVE
  TO case_diary_app,case_diary_service USING (kind='advocate') WITH CHECK (kind='advocate');
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT c.relname FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    JOIN pg_attribute a ON a.attrelid=c.oid
    WHERE n.nspname='app' AND c.relkind='r' AND a.attname='workspace_id' AND NOT a.attisdropped
  LOOP
    EXECUTE format('CREATE POLICY supported_product ON app.%I AS RESTRICTIVE TO case_diary_app,case_diary_service USING (private.supported_workspace(workspace_id)) WITH CHECK (private.supported_workspace(workspace_id))',t.relname);
  END LOOP;
END $$;
CREATE POLICY supported_product ON app.plans AS RESTRICTIVE
  TO case_diary_app,case_diary_service USING (kind='advocate');
CREATE POLICY supported_product ON app.plan_versions AS RESTRICTIVE
  TO case_diary_app,case_diary_service USING (
    EXISTS (SELECT FROM app.plans p WHERE p.id=plan_id AND p.kind='advocate')
  );

-- Security-definer helpers must enforce the same boundary themselves because
-- their owner role intentionally retains access for recovery and checked work.
CREATE OR REPLACE FUNCTION private.member_role(w uuid) RETURNS text LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT m.role FROM app.workspace_memberships m JOIN app.workspaces s ON s.id=m.workspace_id
  WHERE m.workspace_id=w AND w=private.workspace_id() AND m.user_id=private.actor_id()
    AND m.status='active' AND s.kind='advocate' AND s.status='active'
    AND s.deleted_at IS NULL AND private.active_actor();
$$;

CREATE OR REPLACE FUNCTION private.can_case(w uuid,c uuid,operation text DEFAULT 'read')
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT private.active_actor() AND operation IN ('read','edit','download') AND EXISTS (
    SELECT FROM app.cases k JOIN app.workspaces s ON s.id=k.workspace_id
    WHERE k.workspace_id=w AND k.id=c AND k.deleted_at IS NULL
      AND s.kind='advocate' AND s.status='active' AND s.deleted_at IS NULL AND (
      EXISTS (
        SELECT FROM app.workspace_memberships m
        WHERE m.workspace_id=w AND w=private.workspace_id()
          AND m.user_id=private.actor_id() AND m.status='active'
          AND (operation IN ('read','download') OR m.role IN ('owner','admin','advocate','assistant'))
          AND (m.role IN ('owner','admin') OR m.case_scope='all'
            OR (m.role IN ('advocate','assistant') AND k.created_by=m.user_id) OR EXISTS (
            SELECT FROM app.case_assignments a WHERE a.workspace_id=w AND a.case_id=c
              AND a.user_id=m.user_id AND (operation<>'edit' OR a.access_level='edit')
          ))
      ) OR EXISTS (
        SELECT FROM app.case_access_grants g
        JOIN app.workspace_memberships m ON (m.workspace_id,m.user_id)=(g.grantee_workspace_id,g.grantee_user_id)
        JOIN app.workspaces recipient ON recipient.id=m.workspace_id
        WHERE g.workspace_id=w AND g.case_id=c AND g.grantee_user_id=private.actor_id()
          AND g.grantee_workspace_id=private.workspace_id() AND m.status='active'
          AND recipient.kind='advocate' AND recipient.status='active' AND recipient.deleted_at IS NULL
          AND g.revoked_at IS NULL AND (g.expires_at IS NULL OR g.expires_at>statement_timestamp())
          AND (operation<>'edit' OR g.permission='edit')
          AND (operation<>'download' OR g.can_download)
      ))
  );
$$;

CREATE OR REPLACE FUNCTION private.plan_kind_guard() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NOT EXISTS (SELECT FROM app.workspaces w JOIN app.plans p ON p.kind=w.kind
    JOIN app.plan_versions v ON v.plan_id=p.id WHERE w.id=NEW.workspace_id AND v.id=NEW.plan_version_id) THEN
    RAISE EXCEPTION 'Plan must match workspace kind' USING ERRCODE='23514';
  END IF;
  IF TG_OP='INSERT' OR NEW.plan_version_id IS DISTINCT FROM OLD.plan_version_id THEN
    IF NOT EXISTS (SELECT FROM app.plan_versions v JOIN app.plans p ON p.id=v.plan_id
      WHERE v.id=NEW.plan_version_id AND p.kind='advocate' AND p.active) THEN
      RAISE EXCEPTION 'New plan assignments require an active advocate plan' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION app.create_workspace(p_name text,p_kind text) RETURNS uuid LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE w uuid; chosen app.plan_versions;
BEGIN
  IF NOT private.active_actor() THEN RAISE EXCEPTION 'Active authenticated user required' USING ERRCODE='42501'; END IF;
  IF p_kind IS DISTINCT FROM 'advocate' OR btrim(coalesce(p_name,''))='' THEN
    RAISE EXCEPTION 'An advocate workspace name and kind are required' USING ERRCODE='22023';
  END IF;
  SELECT v.* INTO STRICT chosen FROM app.plan_versions v JOIN app.plans p ON p.id=v.plan_id
    WHERE p.code='advocate_free' AND p.kind='advocate' AND p.active AND v.version=1;
  INSERT INTO app.workspaces(name,kind,created_by) VALUES(btrim(p_name),'advocate',private.actor_id()) RETURNING id INTO w;
  INSERT INTO app.workspace_entitlements(workspace_id,plan_version_id,active_case_limit,member_limit)
    VALUES(w,chosen.id,chosen.active_case_limit,chosen.member_limit);
  INSERT INTO app.workspace_memberships(workspace_id,user_id,role,case_scope)
    VALUES(w,private.actor_id(),'owner','all');
  INSERT INTO app.user_preferences(user_id) VALUES(private.actor_id()) ON CONFLICT DO NOTHING;
  RETURN w;
END $$;

CREATE OR REPLACE FUNCTION app.accept_invitation(p_token_hash bytea) RETURNS uuid LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE invitation app.invitations; actor app.users;
BEGIN
  SELECT * INTO actor FROM app.users WHERE id=private.actor_id() AND status='active' AND email_verified_at IS NOT NULL;
  IF NOT FOUND OR octet_length(p_token_hash)<>32 THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
  SELECT * INTO invitation FROM app.invitations WHERE token_hash=p_token_hash FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
  PERFORM private.lock_workspace(invitation.workspace_id);
  IF invitation.revoked_at IS NOT NULL OR invitation.accepted_at IS NOT NULL
    OR invitation.expires_at<=clock_timestamp() OR lower(invitation.email)<>lower(actor.email)
    OR NOT EXISTS (SELECT FROM app.workspaces WHERE id=invitation.workspace_id AND kind='advocate' AND status='active' AND deleted_at IS NULL)
    OR NOT EXISTS (SELECT FROM app.workspace_memberships m JOIN app.users u ON u.id=m.user_id
      WHERE m.workspace_id=invitation.workspace_id AND m.user_id=invitation.invited_by
      AND m.status='active' AND u.status='active' AND (m.role='owner' OR (m.role='admin' AND invitation.role<>'admin')))
  THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
  INSERT INTO app.workspace_memberships(workspace_id,user_id,role,case_scope)
    VALUES(invitation.workspace_id,actor.id,invitation.role,invitation.case_scope);
  INSERT INTO app.case_assignments(workspace_id,case_id,user_id,access_level,assigned_by)
    SELECT workspace_id,case_id,actor.id,
      CASE WHEN invitation.role IN ('admin','advocate','assistant') THEN 'edit' ELSE 'read' END,invitation.invited_by
    FROM app.invitation_cases WHERE workspace_id=invitation.workspace_id AND invitation_id=invitation.id;
  UPDATE app.invitations SET accepted_at=clock_timestamp() WHERE workspace_id=invitation.workspace_id AND id=invitation.id;
  RETURN invitation.workspace_id;
END $$;

COMMENT ON TABLE app.workspaces IS 'Advocate tenant boundary. Existing personal tenants are retained for administrator recovery only; new tenants and runtime access are advocate-only. Kind is immutable.';
COMMENT ON TABLE app.plans IS 'Stable plan identities with immutable kind and versioned pricing. Advocate plans are the current product; legacy personal plans remain inactive for historical references.';
COMMENT ON FUNCTION app.create_workspace(text,text) IS 'Atomically creates an advocate workspace, active Free entitlement and owner from authenticated context. Personal signup is retired.';
