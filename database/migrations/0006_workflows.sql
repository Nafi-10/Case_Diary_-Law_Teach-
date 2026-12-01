SET LOCAL ROLE case_diary_owner;

-- Identity and optimistic concurrency are enforced even for direct SQL writes.
CREATE FUNCTION private.guard_record() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$
DECLARE before_row jsonb; after_row jsonb; key text;
BEGIN
  after_row := to_jsonb(NEW);
  IF TG_OP='UPDATE' THEN
    before_row := to_jsonb(OLD);
    FOREACH key IN ARRAY ARRAY['workspace_id','id','user_id','created_by','created_at',
      'case_id','document_id','party_id','invited_by','assigned_by','granted_by',
      'grantee_user_id','grantee_workspace_id','auth_provider','auth_subject'] LOOP
      IF before_row ? key AND before_row->key IS DISTINCT FROM after_row->key THEN
        RAISE EXCEPTION 'Immutable identity field: %',key USING ERRCODE='23514';
      END IF;
    END LOOP;
    IF before_row ? 'version' AND (after_row->>'version')::bigint <> (before_row->>'version')::bigint+1 THEN
      RAISE EXCEPTION 'Increment version exactly once; reload stale records' USING ERRCODE='40001';
    END IF;
  ELSIF after_row ? 'version' AND (after_row->>'version')::bigint <> 1 THEN
    RAISE EXCEPTION 'New record version must be one' USING ERRCODE='23514';
  END IF;
  IF after_row ? 'timezone' AND NOT EXISTS (
    SELECT FROM pg_timezone_names WHERE name=after_row->>'timezone'
  ) THEN RAISE EXCEPTION 'Unknown IANA timezone' USING ERRCODE='23514'; END IF;
  IF after_row ? 'updated_at' THEN
    NEW := jsonb_populate_record(NEW,jsonb_build_object('updated_at',clock_timestamp()));
  END IF;
  RETURN NEW;
END $$;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['users','user_preferences','advocate_profiles','workspaces',
    'workspace_memberships','invitations','parties','party_contacts','cases','case_parties',
    'case_assignments','invitation_cases','case_access_grants','hearings','case_notes','tasks',
    'reminders','documents','workspace_entitlements','subscriptions','invoices',
    'payment_events','notification_deliveries','outbox_events','retention_policies',
    'legal_holds','deletion_requests'] LOOP
    EXECUTE format('CREATE TRIGGER a_record_guard BEFORE INSERT OR UPDATE ON app.%I FOR EACH ROW EXECUTE FUNCTION private.guard_record()',t);
  END LOOP;
END $$;

-- The write to the workspace serializes capacity and lifecycle changes. Unlike
-- a lock alone, it also produces a serialization failure under REPEATABLE READ
-- when a concurrent transaction has changed capacity since this snapshot.
CREATE FUNCTION private.lock_workspace(w uuid) RETURNS void LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  UPDATE app.workspaces SET updated_at=clock_timestamp() WHERE id=w;
  IF NOT FOUND THEN RAISE EXCEPTION 'Workspace not found' USING ERRCODE='23503'; END IF;
END $$;

CREATE FUNCTION private.capacity_guard() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE w uuid; allowed integer; used bigint; consuming boolean := false;
BEGIN
  w := CASE WHEN TG_OP='DELETE' THEN OLD.workspace_id ELSE NEW.workspace_id END;
  PERFORM private.lock_workspace(w);
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  IF TG_TABLE_NAME='cases' THEN
    consuming := NEW.deleted_at IS NULL AND NEW.status IN ('active','pending');
    IF TG_OP='UPDATE' AND OLD.deleted_at IS NULL AND OLD.status IN ('active','pending') THEN consuming:=false; END IF;
    IF consuming THEN
      SELECT active_case_limit INTO allowed FROM app.workspace_entitlements WHERE workspace_id=w;
      SELECT count(*) INTO used FROM app.cases WHERE workspace_id=w AND deleted_at IS NULL AND status IN ('active','pending');
    END IF;
  ELSIF TG_TABLE_NAME='workspace_memberships' THEN
    consuming := NEW.status='active';
    IF TG_OP='UPDATE' AND OLD.status='active' THEN consuming:=false; END IF;
    IF consuming THEN
      SELECT member_limit INTO allowed FROM app.workspace_entitlements WHERE workspace_id=w;
      SELECT count(*) INTO used FROM app.workspace_memberships WHERE workspace_id=w AND status='active';
    END IF;
  END IF;
  IF consuming AND (allowed IS NULL OR used>=allowed) THEN
    RAISE EXCEPTION 'Workspace % capacity exceeded',TG_TABLE_NAME USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER b_capacity BEFORE INSERT OR UPDATE OR DELETE ON app.cases FOR EACH ROW EXECUTE FUNCTION private.capacity_guard();
CREATE TRIGGER b_capacity BEFORE INSERT OR UPDATE OR DELETE ON app.workspace_memberships FOR EACH ROW EXECUTE FUNCTION private.capacity_guard();
CREATE TRIGGER b_capacity BEFORE INSERT OR UPDATE OR DELETE ON app.workspace_entitlements FOR EACH ROW EXECUTE FUNCTION private.capacity_guard();

CREATE FUNCTION private.plan_kind_guard() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NOT EXISTS (SELECT FROM app.workspaces w JOIN app.plans p ON p.kind=w.kind
    JOIN app.plan_versions v ON v.plan_id=p.id WHERE w.id=NEW.workspace_id AND v.id=NEW.plan_version_id) THEN
    RAISE EXCEPTION 'Plan must match workspace kind' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER b_plan_kind BEFORE INSERT OR UPDATE ON app.workspace_entitlements FOR EACH ROW EXECUTE FUNCTION private.plan_kind_guard();
CREATE TRIGGER b_plan_kind BEFORE INSERT OR UPDATE ON app.subscriptions FOR EACH ROW EXECUTE FUNCTION private.plan_kind_guard();

CREATE FUNCTION private.membership_guard() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$
BEGIN
  IF pg_has_role(current_user,'case_diary_app','member')
    AND NOT pg_has_role(current_user,'case_diary_owner','member') AND NOT private.is_owner(NEW.workspace_id) THEN
    IF NEW.role IN ('owner','admin') OR (TG_OP='UPDATE' AND OLD.role IN ('owner','admin')) THEN
      RAISE EXCEPTION 'Only an owner may manage owner or admin privileges' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER a_privilege_guard BEFORE INSERT OR UPDATE ON app.workspace_memberships FOR EACH ROW EXECUTE FUNCTION private.membership_guard();
CREATE TRIGGER a_privilege_guard BEFORE INSERT OR UPDATE ON app.invitations FOR EACH ROW EXECUTE FUNCTION private.membership_guard();

CREATE FUNCTION private.require_owner() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE w uuid;
BEGIN
  IF TG_TABLE_NAME='workspaces' THEN w:=NEW.id;
  ELSIF TG_OP='DELETE' THEN w:=OLD.workspace_id;
  ELSE w:=NEW.workspace_id; END IF;
  IF EXISTS (SELECT FROM app.workspaces WHERE id=w) AND NOT EXISTS (
    SELECT FROM app.workspace_memberships WHERE workspace_id=w AND role='owner' AND status='active'
  ) THEN RAISE EXCEPTION 'Workspace must retain an active owner' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER workspace_requires_owner AFTER INSERT ON app.workspaces
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.require_owner();
CREATE CONSTRAINT TRIGGER membership_requires_owner AFTER INSERT OR UPDATE OR DELETE ON app.workspace_memberships
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION private.require_owner();

CREATE FUNCTION private.immutable_record() RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP='UPDATE' AND TG_TABLE_NAME IN ('document_versions','profile_assets')
    AND (to_jsonb(NEW)-'scan_status')=(to_jsonb(OLD)-'scan_status') THEN RETURN NEW; END IF;
  RAISE EXCEPTION '% records are immutable; append a new version',TG_TABLE_NAME USING ERRCODE='23514';
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['document_versions','profile_assets','plan_versions','audit_events','case_status_events'] LOOP
    EXECUTE format('CREATE TRIGGER immutable_record BEFORE UPDATE OR DELETE ON app.%I FOR EACH ROW EXECUTE FUNCTION private.immutable_record()',t);
  END LOOP;
END $$;

CREATE FUNCTION private.has_hold(w uuid,c uuid DEFAULT NULL) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM app.legal_holds WHERE workspace_id=w AND released_at IS NULL
    AND (c IS NULL OR case_id IS NULL OR case_id=c));
$$;
CREATE FUNCTION private.lifecycle_guard() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE w uuid; c uuid; old_data jsonb; new_data jsonb;
BEGIN
  IF TG_TABLE_NAME='legal_holds' THEN
    PERFORM private.lock_workspace(NEW.workspace_id);
    RETURN NEW;
  END IF;
  old_data:=to_jsonb(OLD); new_data:=to_jsonb(NEW);
  IF TG_TABLE_NAME='workspaces' THEN
    w:=OLD.id;
    -- Internal serialization writes only change updated_at.
    IF TG_OP='UPDATE' AND OLD.deleted_at IS NOT DISTINCT FROM NEW.deleted_at THEN RETURN NEW; END IF;
  ELSE
    w:=OLD.workspace_id;
    IF TG_TABLE_NAME='cases' THEN c:=OLD.id;
    ELSIF old_data ? 'case_id' THEN c:=(old_data->>'case_id')::uuid;
    ELSIF TG_TABLE_NAME='document_versions' THEN
      SELECT case_id INTO c FROM app.documents WHERE workspace_id=w AND id=OLD.document_id;
    END IF;
    PERFORM private.lock_workspace(w);
  END IF;
  IF TG_OP='UPDATE' AND (old_data-ARRAY['updated_at','version','scan_status'])=(new_data-ARRAY['updated_at','version','scan_status']) THEN RETURN NEW; END IF;
  IF private.has_hold(w,c) THEN
    RAISE EXCEPTION 'Active legal hold prevents destructive changes' USING ERRCODE='23514';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $$;
CREATE TRIGGER b_hold_lock BEFORE INSERT OR UPDATE ON app.legal_holds FOR EACH ROW EXECUTE FUNCTION private.lifecycle_guard();
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['workspaces','cases','parties','party_contacts','case_parties','hearings','case_notes','documents','document_versions'] LOOP
    EXECUTE format('CREATE TRIGGER c_lifecycle BEFORE UPDATE OR DELETE ON app.%I FOR EACH ROW EXECUTE FUNCTION private.lifecycle_guard()',t);
  END LOOP;
END $$;

CREATE FUNCTION private.audit_change() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE old_data jsonb; new_data jsonb; row_data jsonb; changed jsonb; w uuid;
BEGIN
  old_data:=CASE WHEN TG_OP='INSERT' THEN '{}'::jsonb ELSE to_jsonb(OLD) END;
  new_data:=CASE WHEN TG_OP='DELETE' THEN '{}'::jsonb ELSE to_jsonb(NEW) END;
  row_data:=CASE WHEN TG_OP='DELETE' THEN old_data ELSE new_data END;
  SELECT coalesce(jsonb_agg(key ORDER BY key),'[]'::jsonb) INTO changed
    FROM jsonb_object_keys(old_data || new_data) key
    WHERE key NOT IN ('updated_at','token_hash') AND old_data->key IS DISTINCT FROM new_data->key;
  IF changed='[]'::jsonb THEN RETURN NULL; END IF;
  w:=CASE WHEN TG_TABLE_NAME='workspaces' THEN (row_data->>'id')::uuid ELSE (row_data->>'workspace_id')::uuid END;
  INSERT INTO app.audit_events(workspace_id,actor_id,action,entity_table,entity_id,metadata)
    VALUES(w,private.actor_id(),lower(TG_OP),TG_TABLE_NAME,(row_data->>'id')::uuid,
      jsonb_build_object('changed_fields',changed,'keys',jsonb_strip_nulls(jsonb_build_object(
        'user_id',row_data->'user_id','case_id',row_data->'case_id','party_id',row_data->'party_id',
        'resource_type',row_data->'resource_type'))));
  RETURN NULL;
END $$;
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['workspaces','workspace_memberships','invitations','parties','party_contacts','cases',
    'case_parties','case_assignments','case_access_grants','hearings','case_notes','tasks','reminders',
    'documents','document_versions','workspace_entitlements','subscriptions','invoices','retention_policies',
    'legal_holds','deletion_requests'] LOOP
    EXECUTE format('CREATE TRIGGER z_audit AFTER INSERT OR UPDATE OR DELETE ON app.%I FOR EACH ROW EXECUTE FUNCTION private.audit_change()',t);
  END LOOP;
END $$;

CREATE FUNCTION private.case_history() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO app.case_status_events(workspace_id,case_id,from_status,to_status,actor_id)
    VALUES(NEW.workspace_id,NEW.id,CASE WHEN TG_OP='UPDATE' THEN OLD.status ELSE NULL END,NEW.status,private.actor_id());
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER y_case_history AFTER INSERT OR UPDATE ON app.cases FOR EACH ROW EXECUTE FUNCTION private.case_history();

CREATE FUNCTION private.enqueue_change() RETURNS trigger LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  INSERT INTO app.outbox_events(workspace_id,aggregate_type,aggregate_id,event_type,payload,dedupe_key)
  VALUES(NEW.workspace_id,TG_TABLE_NAME,NEW.id,TG_TABLE_NAME||'.'||lower(TG_OP),
    jsonb_build_object('id',NEW.id,'case_id',to_jsonb(NEW)->'case_id'),gen_random_uuid()::text);
  RETURN NULL;
END $$;
CREATE TRIGGER y_hearing_event AFTER INSERT OR UPDATE ON app.hearings FOR EACH ROW EXECUTE FUNCTION private.enqueue_change();
CREATE TRIGGER y_reminder_event AFTER INSERT OR UPDATE ON app.reminders FOR EACH ROW EXECUTE FUNCTION private.enqueue_change();
CREATE TRIGGER y_case_event AFTER INSERT OR UPDATE ON app.cases FOR EACH ROW EXECUTE FUNCTION private.enqueue_change();

CREATE FUNCTION app.create_workspace(p_name text,p_kind text) RETURNS uuid LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE w uuid; chosen app.plan_versions;
BEGIN
  IF NOT private.active_actor() THEN RAISE EXCEPTION 'Active authenticated user required' USING ERRCODE='42501'; END IF;
  IF p_kind NOT IN ('advocate','personal') OR p_kind IS NULL OR btrim(coalesce(p_name,''))='' THEN
    RAISE EXCEPTION 'Workspace name and kind are required' USING ERRCODE='22023';
  END IF;
  SELECT v.* INTO STRICT chosen FROM app.plan_versions v JOIN app.plans p ON p.id=v.plan_id
    WHERE p.code=p_kind||'_free' AND v.version=1;
  INSERT INTO app.workspaces(name,kind,created_by) VALUES(btrim(p_name),p_kind,private.actor_id()) RETURNING id INTO w;
  INSERT INTO app.workspace_entitlements(workspace_id,plan_version_id,active_case_limit,member_limit)
    VALUES(w,chosen.id,chosen.active_case_limit,chosen.member_limit);
  INSERT INTO app.workspace_memberships(workspace_id,user_id,role,case_scope)
    VALUES(w,private.actor_id(),'owner','all');
  INSERT INTO app.user_preferences(user_id) VALUES(private.actor_id()) ON CONFLICT DO NOTHING;
  RETURN w;
END $$;

CREATE FUNCTION app.update_case(p_workspace uuid,p_case uuid,p_expected_version bigint,p_changes jsonb)
RETURNS app.cases LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
DECLARE existing app.cases; proposed app.cases; saved app.cases;
BEGIN
  IF jsonb_typeof(p_changes) IS DISTINCT FROM 'object' OR EXISTS (
    SELECT FROM jsonb_object_keys(p_changes) key WHERE key NOT IN
      ('case_number','normalized_case_number','court_id','case_type','filing_date','status','title')
  ) THEN RAISE EXCEPTION 'Unsupported case patch' USING ERRCODE='22023'; END IF;
  IF NOT private.can_case(p_workspace,p_case,'edit') THEN RAISE EXCEPTION 'Case edit denied' USING ERRCODE='42501'; END IF;
  SELECT * INTO existing FROM app.cases WHERE workspace_id=p_workspace AND id=p_case;
  proposed:=jsonb_populate_record(existing,p_changes);
  UPDATE app.cases SET case_number=proposed.case_number,normalized_case_number=proposed.normalized_case_number,
    court_id=proposed.court_id,case_type=proposed.case_type,filing_date=proposed.filing_date,
    status=proposed.status,title=proposed.title,version=p_expected_version+1
    WHERE workspace_id=p_workspace AND id=p_case AND version=p_expected_version RETURNING * INTO saved;
  IF NOT FOUND THEN RAISE EXCEPTION 'Case changed; reload before saving' USING ERRCODE='40001'; END IF;
  RETURN saved;
END $$;

CREATE FUNCTION app.accept_invitation(p_token_hash bytea) RETURNS uuid LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE invitation app.invitations; actor app.users;
BEGIN
  SELECT * INTO actor FROM app.users WHERE id=private.actor_id() AND status='active' AND email_verified_at IS NOT NULL;
  IF NOT FOUND OR octet_length(p_token_hash)<>32 THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
  SELECT * INTO invitation FROM app.invitations WHERE token_hash=p_token_hash FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='42501'; END IF;
  -- Recheck authorization after the same lock used by membership/quota changes.
  -- A concurrent inviter demotion or workspace suspension must win before admission.
  PERFORM private.lock_workspace(invitation.workspace_id);
  IF invitation.revoked_at IS NOT NULL OR invitation.accepted_at IS NOT NULL
    OR invitation.expires_at<=clock_timestamp() OR lower(invitation.email)<>lower(actor.email)
    OR NOT EXISTS (SELECT FROM app.workspaces WHERE id=invitation.workspace_id AND status='active' AND deleted_at IS NULL)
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

CREATE FUNCTION app.transfer_ownership(p_workspace uuid,p_new_owner uuid) RETURNS void LANGUAGE plpgsql
SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM private.lock_workspace(p_workspace);
  IF NOT private.is_owner(p_workspace) THEN RAISE EXCEPTION 'Owner required' USING ERRCODE='42501'; END IF;
  IF p_new_owner=private.actor_id() THEN RETURN; END IF;
  IF NOT EXISTS (SELECT FROM app.workspace_memberships WHERE workspace_id=p_workspace AND user_id=p_new_owner AND status='active') THEN
    RAISE EXCEPTION 'New owner must be an active member' USING ERRCODE='23514';
  END IF;
  UPDATE app.workspace_memberships SET role='owner',case_scope='all' WHERE workspace_id=p_workspace AND user_id=p_new_owner;
  UPDATE app.workspace_memberships SET role='admin' WHERE workspace_id=p_workspace AND user_id=private.actor_id();
END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.create_workspace(text,text),app.update_case(uuid,uuid,bigint,jsonb),
  app.accept_invitation(bytea),app.transfer_ownership(uuid,uuid) TO case_diary_app;
COMMENT ON FUNCTION app.create_workspace(text,text) IS 'Atomically creates a workspace, free entitlement and active owner from authenticated transaction context.';
COMMENT ON FUNCTION app.update_case(uuid,uuid,bigint,jsonb) IS 'RLS-aware optimistic case update; stale writes raise SQLSTATE 40001.';
COMMENT ON FUNCTION app.accept_invitation(bytea) IS 'Accept a SHA-256 invitation token hash for the verified identity email; backend supplies hash, never a logged raw token.';
COMMENT ON FUNCTION app.transfer_ownership(uuid,uuid) IS 'Atomic owner transfer to an existing active member; prior owner becomes admin.';
