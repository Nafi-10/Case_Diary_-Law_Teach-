SET LOCAL ROLE case_diary_owner;

-- Only the trusted function owner can evaluate ACL tables without recursive RLS.
-- It is NOT a role that may be granted to either runtime login.
DO $$ DECLARE t record; BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'app' LOOP
    EXECUTE format('ALTER TABLE app.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    EXECUTE format('ALTER TABLE app.%I FORCE ROW LEVEL SECURITY', t.tablename);
    EXECUTE format('CREATE POLICY owner_internal ON app.%I TO case_diary_owner USING (true) WITH CHECK (true)', t.tablename);
  END LOOP;
END $$;

CREATE FUNCTION private.active_actor() RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM app.users WHERE id = private.actor_id() AND status = 'active');
$$;

CREATE FUNCTION private.member_role(w uuid) RETURNS text LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT m.role FROM app.workspace_memberships m JOIN app.workspaces s ON s.id = m.workspace_id
  WHERE m.workspace_id = w AND w = private.workspace_id() AND m.user_id = private.actor_id()
    AND m.status = 'active' AND s.status = 'active' AND s.deleted_at IS NULL AND private.active_actor();
$$;
CREATE FUNCTION private.is_manager(w uuid) RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog AS $$ SELECT coalesce(private.member_role(w) IN ('owner','admin'),false); $$;
CREATE FUNCTION private.is_owner(w uuid) RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog AS $$ SELECT coalesce(private.member_role(w) = 'owner',false); $$;
CREATE FUNCTION private.is_writer(w uuid) RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog AS $$ SELECT coalesce(private.member_role(w) IN ('owner','admin','advocate','assistant'),false); $$;
CREATE FUNCTION private.is_staff(w uuid) RETURNS boolean LANGUAGE sql STABLE
SET search_path = pg_catalog AS $$ SELECT coalesce(private.member_role(w) IN ('owner','admin','advocate','assistant','viewer'),false); $$;
CREATE FUNCTION private.all_cases(w uuid) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT private.member_role(w) IS NOT NULL AND EXISTS (SELECT FROM app.workspace_memberships
    WHERE workspace_id=w AND user_id=private.actor_id() AND case_scope='all');
$$;

CREATE FUNCTION private.can_case(w uuid, c uuid, operation text DEFAULT 'read')
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT private.active_actor() AND operation IN ('read','edit','download') AND EXISTS (
    SELECT FROM app.cases k JOIN app.workspaces s ON s.id = k.workspace_id
    WHERE k.workspace_id = w AND k.id = c AND k.deleted_at IS NULL
      AND s.status = 'active' AND s.deleted_at IS NULL AND (
      EXISTS (
        SELECT FROM app.workspace_memberships m
        WHERE m.workspace_id = w AND w = private.workspace_id()
          AND m.user_id = private.actor_id() AND m.status = 'active'
          AND (operation IN ('read','download') OR m.role IN ('owner','admin','advocate','assistant'))
          AND (m.role IN ('owner','admin') OR m.case_scope = 'all'
            OR (m.role IN ('advocate','assistant') AND k.created_by=m.user_id) OR EXISTS (
            SELECT FROM app.case_assignments a WHERE a.workspace_id = w AND a.case_id = c
              AND a.user_id = m.user_id AND (operation <> 'edit' OR a.access_level = 'edit')
          ))
      ) OR EXISTS (
        SELECT FROM app.case_access_grants g
        JOIN app.workspace_memberships m ON (m.workspace_id,m.user_id) = (g.grantee_workspace_id,g.grantee_user_id)
        JOIN app.workspaces recipient ON recipient.id = m.workspace_id
        WHERE g.workspace_id = w AND g.case_id = c AND g.grantee_user_id = private.actor_id()
          AND g.grantee_workspace_id = private.workspace_id() AND m.status = 'active'
          AND recipient.status = 'active' AND recipient.deleted_at IS NULL AND g.revoked_at IS NULL
          AND (g.expires_at IS NULL OR g.expires_at > statement_timestamp())
          AND (operation <> 'edit' OR g.permission = 'edit')
          AND (operation <> 'download' OR g.can_download)
      ))
  );
$$;

CREATE FUNCTION private.internal_case(w uuid,c uuid,editing boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SET search_path = pg_catalog AS $$
  SELECT private.is_staff(w) AND private.can_case(w,c,CASE WHEN editing THEN 'edit' ELSE 'read' END);
$$;

CREATE FUNCTION private.can_party(w uuid,p uuid) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT private.is_staff(w) AND EXISTS (SELECT FROM app.parties a
    WHERE a.workspace_id=w AND a.id=p AND a.deleted_at IS NULL AND
      (private.is_manager(w) OR a.created_by=private.actor_id() OR EXISTS (
        SELECT FROM app.case_parties cp WHERE cp.workspace_id=w AND cp.party_id=p
          AND private.internal_case(w,cp.case_id)
      )));
$$;

CREATE FUNCTION private.can_document(w uuid,d uuid,download boolean DEFAULT false)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM app.documents doc WHERE doc.workspace_id=w AND doc.id=d
    AND doc.deleted_at IS NULL AND (
      (doc.case_id IS NULL AND private.is_staff(w)
        AND (private.is_manager(w) OR doc.created_by=private.actor_id()))
      OR (doc.case_id IS NOT NULL AND (
        private.internal_case(w,doc.case_id)
        OR (doc.visibility='shared' AND private.can_case(w,doc.case_id,
          CASE WHEN download THEN 'download' ELSE 'read' END))
      ))));
$$;

CREATE FUNCTION private.edit_document(w uuid,d uuid) RETURNS boolean LANGUAGE sql STABLE
SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT EXISTS (SELECT FROM app.documents doc WHERE doc.workspace_id=w AND doc.id=d
    AND doc.deleted_at IS NULL AND private.is_writer(w) AND (
      (doc.case_id IS NULL AND (private.is_manager(w) OR doc.created_by=private.actor_id()))
      OR private.internal_case(w,doc.case_id,true)));
$$;

-- Identity: only self-service columns are writable. A safe directory function
-- supplies colleague names without disclosing their auth subjects/contact data.
CREATE POLICY self_identity ON app.users FOR SELECT TO case_diary_app USING (id=private.actor_id() AND private.active_actor());
CREATE POLICY self_identity_update ON app.users FOR UPDATE TO case_diary_app
  USING (id=private.actor_id() AND private.active_actor()) WITH CHECK (id=private.actor_id());
GRANT SELECT ON app.users TO case_diary_app;
GRANT UPDATE(display_name,phone,locale) ON app.users TO case_diary_app;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['user_preferences','advocate_profiles'] LOOP
    EXECUTE format('CREATE POLICY self_profile ON app.%I TO case_diary_app USING (user_id=private.actor_id() AND private.active_actor()) WITH CHECK (user_id=private.actor_id() AND private.active_actor())',t);
  END LOOP;
END $$;
GRANT SELECT,INSERT,UPDATE ON app.user_preferences TO case_diary_app;
GRANT SELECT ON app.advocate_profiles TO case_diary_app;
GRANT INSERT(user_id,enrollment,association,location), UPDATE(enrollment,association,location)
  ON app.advocate_profiles TO case_diary_app;
CREATE POLICY own_clean_asset ON app.profile_assets FOR SELECT TO case_diary_app
  USING (user_id=private.actor_id() AND private.active_actor() AND scan_status='clean');
GRANT SELECT ON app.profile_assets TO case_diary_app;

CREATE POLICY member_workspace ON app.workspaces FOR SELECT TO case_diary_app USING (private.member_role(id) IS NOT NULL);
CREATE POLICY manage_workspace ON app.workspaces FOR UPDATE TO case_diary_app
  USING (private.is_manager(id)) WITH CHECK (private.is_manager(id));
GRANT SELECT ON app.workspaces TO case_diary_app;
GRANT UPDATE(name,timezone) ON app.workspaces TO case_diary_app;
CREATE POLICY member_directory ON app.workspace_memberships FOR SELECT TO case_diary_app USING (private.member_role(workspace_id) IS NOT NULL);
CREATE POLICY manage_member ON app.workspace_memberships FOR UPDATE TO case_diary_app
  USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
GRANT SELECT ON app.workspace_memberships TO case_diary_app;
GRANT UPDATE(role,case_scope,status) ON app.workspace_memberships TO case_diary_app;

CREATE POLICY read_invitation ON app.invitations FOR SELECT TO case_diary_app USING (private.is_manager(workspace_id));
CREATE POLICY create_invitation ON app.invitations FOR INSERT TO case_diary_app
  WITH CHECK (private.is_manager(workspace_id) AND invited_by=private.actor_id());
CREATE POLICY revoke_invitation ON app.invitations FOR UPDATE TO case_diary_app
  USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
GRANT SELECT(workspace_id,id,email,role,case_scope,expires_at,accepted_at,revoked_at,invited_by,created_at),
  INSERT(workspace_id,id,email,role,case_scope,token_hash,expires_at,invited_by),
  UPDATE(revoked_at) ON app.invitations TO case_diary_app;
CREATE POLICY manage_invitation_cases ON app.invitation_cases TO case_diary_app
  USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
GRANT SELECT,INSERT,DELETE ON app.invitation_cases TO case_diary_app;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['courts','court_translations','plans','plan_versions'] LOOP
    EXECUTE format('CREATE POLICY reference_read ON app.%I FOR SELECT TO case_diary_app,case_diary_service USING (true)',t);
    EXECUTE format('GRANT SELECT ON app.%I TO case_diary_app,case_diary_service',t);
  END LOOP;
END $$;

CREATE POLICY party_read ON app.parties FOR SELECT TO case_diary_app USING (deleted_at IS NULL AND
  ((private.is_staff(workspace_id) AND (private.is_manager(workspace_id) OR created_by=private.actor_id())) OR private.can_party(workspace_id,id)));
CREATE POLICY party_insert ON app.parties FOR INSERT TO case_diary_app WITH CHECK (private.is_writer(workspace_id) AND created_by=private.actor_id());
CREATE POLICY party_update ON app.parties FOR UPDATE TO case_diary_app USING (private.is_writer(workspace_id) AND private.can_party(workspace_id,id))
  WITH CHECK (private.is_writer(workspace_id) AND private.can_party(workspace_id,id));
GRANT SELECT,INSERT ON app.parties TO case_diary_app;
GRANT UPDATE(display_name,kind) ON app.parties TO case_diary_app;
CREATE POLICY contacts_read ON app.party_contacts FOR SELECT TO case_diary_app USING (private.can_party(workspace_id,party_id));
CREATE POLICY contacts_insert ON app.party_contacts FOR INSERT TO case_diary_app WITH CHECK (private.is_writer(workspace_id) AND private.can_party(workspace_id,party_id));
CREATE POLICY contacts_update ON app.party_contacts FOR UPDATE TO case_diary_app USING (private.is_writer(workspace_id) AND private.can_party(workspace_id,party_id))
  WITH CHECK (private.is_writer(workspace_id) AND private.can_party(workspace_id,party_id));
GRANT SELECT,INSERT ON app.party_contacts TO case_diary_app;
GRANT UPDATE(kind,value) ON app.party_contacts TO case_diary_app;

CREATE POLICY case_read ON app.cases FOR SELECT TO case_diary_app USING (deleted_at IS NULL AND (
  private.is_manager(workspace_id) OR private.all_cases(workspace_id)
  OR (private.is_writer(workspace_id) AND created_by=private.actor_id())
  OR private.can_case(workspace_id,id)));
CREATE POLICY case_insert ON app.cases FOR INSERT TO case_diary_app WITH CHECK (private.is_writer(workspace_id) AND created_by=private.actor_id());
CREATE POLICY case_update ON app.cases FOR UPDATE TO case_diary_app USING (private.can_case(workspace_id,id,'edit')) WITH CHECK (private.can_case(workspace_id,id,'edit'));
GRANT SELECT,INSERT ON app.cases TO case_diary_app;
GRANT UPDATE(case_number,normalized_case_number,court_id,case_type,filing_date,status,title,version) ON app.cases TO case_diary_app;

CREATE POLICY participant_read ON app.case_parties FOR SELECT TO case_diary_app USING (private.can_case(workspace_id,case_id));
CREATE POLICY participant_insert ON app.case_parties FOR INSERT TO case_diary_app
  WITH CHECK (private.internal_case(workspace_id,case_id,true) AND private.can_party(workspace_id,party_id));
CREATE POLICY participant_update ON app.case_parties FOR UPDATE TO case_diary_app
  USING (private.internal_case(workspace_id,case_id,true)) WITH CHECK (private.internal_case(workspace_id,case_id,true));
GRANT SELECT,INSERT ON app.case_parties TO case_diary_app;
GRANT UPDATE(name_snapshot) ON app.case_parties TO case_diary_app;

CREATE POLICY assignments_read ON app.case_assignments FOR SELECT TO case_diary_app USING (private.member_role(workspace_id) IS NOT NULL AND private.can_case(workspace_id,case_id));
CREATE POLICY assignments_insert ON app.case_assignments FOR INSERT TO case_diary_app WITH CHECK (private.is_manager(workspace_id) AND assigned_by=private.actor_id());
CREATE POLICY assignments_update ON app.case_assignments FOR UPDATE TO case_diary_app USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
CREATE POLICY assignments_delete ON app.case_assignments FOR DELETE TO case_diary_app USING (private.is_manager(workspace_id));
GRANT SELECT,INSERT,DELETE ON app.case_assignments TO case_diary_app;
GRANT UPDATE(access_level) ON app.case_assignments TO case_diary_app;

CREATE POLICY grants_read ON app.case_access_grants FOR SELECT TO case_diary_app USING (
  private.is_manager(workspace_id) OR (grantee_user_id=private.actor_id()
  AND grantee_workspace_id=private.workspace_id() AND private.can_case(workspace_id,case_id)));
CREATE POLICY grants_insert ON app.case_access_grants FOR INSERT TO case_diary_app
  WITH CHECK (private.is_manager(workspace_id) AND granted_by=private.actor_id());
CREATE POLICY grants_update ON app.case_access_grants FOR UPDATE TO case_diary_app USING (private.is_manager(workspace_id)) WITH CHECK (private.is_manager(workspace_id));
GRANT SELECT,INSERT ON app.case_access_grants TO case_diary_app;
GRANT UPDATE(permission,can_download,expires_at,revoked_at) ON app.case_access_grants TO case_diary_app;

CREATE POLICY hearing_read ON app.hearings FOR SELECT TO case_diary_app USING (private.can_case(workspace_id,case_id));
CREATE POLICY hearing_insert ON app.hearings FOR INSERT TO case_diary_app WITH CHECK (private.can_case(workspace_id,case_id,'edit') AND created_by=private.actor_id());
CREATE POLICY hearing_update ON app.hearings FOR UPDATE TO case_diary_app USING (private.can_case(workspace_id,case_id,'edit')) WITH CHECK (private.can_case(workspace_id,case_id,'edit'));
GRANT SELECT,INSERT ON app.hearings TO case_diary_app;
GRANT UPDATE(hearing_date,hearing_time,timezone,proceeding,outcome,status,version) ON app.hearings TO case_diary_app;

CREATE POLICY note_read ON app.case_notes FOR SELECT TO case_diary_app USING (
  private.internal_case(workspace_id,case_id) OR (visibility='shared' AND private.can_case(workspace_id,case_id)));
CREATE POLICY note_insert ON app.case_notes FOR INSERT TO case_diary_app WITH CHECK (
  created_by=private.actor_id() AND (private.internal_case(workspace_id,case_id,true)
    OR (visibility='shared' AND private.can_case(workspace_id,case_id,'edit'))));
CREATE POLICY note_update ON app.case_notes FOR UPDATE TO case_diary_app USING (
  private.internal_case(workspace_id,case_id,true) OR (visibility='shared' AND private.can_case(workspace_id,case_id,'edit')))
  WITH CHECK (private.internal_case(workspace_id,case_id,true) OR (visibility='shared' AND private.can_case(workspace_id,case_id,'edit')));
GRANT SELECT,INSERT ON app.case_notes TO case_diary_app;
GRANT UPDATE(body,visibility,version) ON app.case_notes TO case_diary_app;
CREATE POLICY status_read ON app.case_status_events FOR SELECT TO case_diary_app USING (private.can_case(workspace_id,case_id));
GRANT SELECT ON app.case_status_events TO case_diary_app;

CREATE POLICY task_read ON app.tasks FOR SELECT TO case_diary_app USING (
  private.is_staff(workspace_id) AND ((case_id IS NOT NULL AND private.internal_case(workspace_id,case_id))
  OR (case_id IS NULL AND (private.is_manager(workspace_id) OR created_by=private.actor_id() OR assignee_user_id=private.actor_id()))));
CREATE POLICY task_insert ON app.tasks FOR INSERT TO case_diary_app WITH CHECK (
  private.is_writer(workspace_id) AND created_by=private.actor_id() AND (case_id IS NULL OR private.internal_case(workspace_id,case_id,true)));
CREATE POLICY task_update ON app.tasks FOR UPDATE TO case_diary_app USING (
  private.is_writer(workspace_id) AND ((case_id IS NOT NULL AND private.internal_case(workspace_id,case_id,true))
  OR (case_id IS NULL AND (private.is_manager(workspace_id) OR created_by=private.actor_id() OR assignee_user_id=private.actor_id()))))
  WITH CHECK (private.is_writer(workspace_id) AND (case_id IS NULL OR private.internal_case(workspace_id,case_id,true)));
GRANT SELECT,INSERT ON app.tasks TO case_diary_app;
GRANT UPDATE(assignee_user_id,title,description,priority,due_date,status,completed_at,version) ON app.tasks TO case_diary_app;

CREATE POLICY own_reminder ON app.reminders TO case_diary_app USING (
  user_id=private.actor_id() AND private.member_role(workspace_id) IS NOT NULL AND (case_id IS NULL OR private.can_case(workspace_id,case_id)))
  WITH CHECK (user_id=private.actor_id() AND created_by=private.actor_id() AND private.member_role(workspace_id) IS NOT NULL
  AND (case_id IS NULL OR private.can_case(workspace_id,case_id)));
GRANT SELECT,INSERT ON app.reminders TO case_diary_app;
GRANT UPDATE(title,scheduled_at,status) ON app.reminders TO case_diary_app;

CREATE POLICY document_read ON app.documents FOR SELECT TO case_diary_app USING (deleted_at IS NULL AND (
  (case_id IS NULL AND private.is_staff(workspace_id) AND (private.is_manager(workspace_id) OR created_by=private.actor_id()))
  OR (case_id IS NOT NULL AND (private.internal_case(workspace_id,case_id)
    OR (visibility='shared' AND private.can_case(workspace_id,case_id))))));
CREATE POLICY document_insert ON app.documents FOR INSERT TO case_diary_app WITH CHECK (
  private.is_writer(workspace_id) AND created_by=private.actor_id() AND (case_id IS NULL OR private.internal_case(workspace_id,case_id,true)));
CREATE POLICY document_update ON app.documents FOR UPDATE TO case_diary_app USING (private.edit_document(workspace_id,id)) WITH CHECK (private.edit_document(workspace_id,id));
GRANT SELECT,INSERT ON app.documents TO case_diary_app;
GRANT UPDATE(title,category,visibility,version) ON app.documents TO case_diary_app;
CREATE POLICY clean_download ON app.document_versions FOR SELECT TO case_diary_app USING (
  scan_status='clean' AND private.can_document(workspace_id,document_id,true));
GRANT SELECT ON app.document_versions TO case_diary_app;

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['workspace_entitlements','subscriptions','invoices','retention_policies','legal_holds','deletion_requests','audit_events'] LOOP
    EXECUTE format('CREATE POLICY manager_read ON app.%I FOR SELECT TO case_diary_app USING (private.is_manager(workspace_id))',t);
    EXECUTE format('GRANT SELECT ON app.%I TO case_diary_app',t);
  END LOOP;
END $$;
CREATE POLICY member_entitlement ON app.workspace_entitlements FOR SELECT TO case_diary_app USING (private.member_role(workspace_id) IS NOT NULL);
CREATE POLICY own_delivery ON app.notification_deliveries FOR SELECT TO case_diary_app USING (
  user_id=private.actor_id() AND private.member_role(workspace_id) IS NOT NULL);
GRANT SELECT ON app.notification_deliveries TO case_diary_app;
CREATE POLICY deletion_request_insert ON app.deletion_requests FOR INSERT TO case_diary_app
  WITH CHECK (private.is_owner(workspace_id) AND requested_by=private.actor_id() AND status='pending'
    AND completed_at IS NULL AND eligible_after IS NULL);
GRANT INSERT(workspace_id,id,case_id,requested_by,reason) ON app.deletion_requests TO case_diary_app;

-- Service credential: trusted identity/billing/upload/delivery/lifecycle workers.
-- It cannot read/write case content, parties, notes or hearings through table grants.
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['users','user_preferences','advocate_profiles','profile_assets','workspaces',
    'workspace_memberships','invitations','invitation_cases','workspace_entitlements','subscriptions','invoices',
    'payment_events','notification_deliveries','outbox_events','audit_events','retention_policies',
    'legal_holds','deletion_requests','document_versions'] LOOP
    EXECUTE format('CREATE POLICY service_control ON app.%I TO case_diary_service USING (true) WITH CHECK (true)',t);
  END LOOP;
END $$;
GRANT SELECT,INSERT ON app.users TO case_diary_service;
GRANT UPDATE(email,email_verified_at,display_name,phone,status,locale) ON app.users TO case_diary_service;
GRANT SELECT,INSERT,UPDATE ON app.user_preferences TO case_diary_service;
GRANT SELECT,INSERT ON app.advocate_profiles TO case_diary_service;
GRANT UPDATE(verification,bonus_eligible) ON app.advocate_profiles TO case_diary_service;
GRANT SELECT,INSERT ON app.profile_assets TO case_diary_service;
GRANT UPDATE(scan_status) ON app.profile_assets TO case_diary_service;
GRANT SELECT ON app.workspaces,app.workspace_memberships,app.invitations,app.invitation_cases TO case_diary_service;
GRANT UPDATE(status,deleted_at) ON app.workspaces TO case_diary_service;
GRANT SELECT,UPDATE ON app.workspace_entitlements TO case_diary_service;
GRANT SELECT,INSERT,UPDATE ON app.subscriptions,app.invoices,app.payment_events,
  app.notification_deliveries,app.outbox_events,app.retention_policies,app.legal_holds,app.deletion_requests TO case_diary_service;
GRANT SELECT,INSERT ON app.audit_events,app.document_versions TO case_diary_service;
GRANT UPDATE(scan_status) ON app.document_versions TO case_diary_service;

CREATE FUNCTION app.member_directory()
RETURNS TABLE(user_id uuid,display_name text,role text,status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog AS $$
  SELECT m.user_id,u.display_name,m.role,m.status FROM app.workspace_memberships m
  JOIN app.users u ON u.id=m.user_id WHERE m.workspace_id=private.workspace_id()
    AND private.member_role(m.workspace_id) IS NOT NULL;
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA private FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private TO case_diary_app;
GRANT EXECUTE ON FUNCTION app.member_directory() TO case_diary_app;
