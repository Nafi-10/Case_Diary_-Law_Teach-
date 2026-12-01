SET LOCAL ROLE case_diary_owner;

-- Monthly demo catalog approved on 2026-12-01. Append only the changed Pro and
-- Max offers; Free, Starter and Plus keep their original version-1 allowances.
-- Existing subscriptions and effective entitlements retain their selected
-- version until a trusted billing workflow explicitly applies a transition.
WITH revised (code, price_minor, active_case_limit, member_limit) AS (
    VALUES
        ('advocate_pro', 149900::bigint, 500, 5),
        ('advocate_max', 249900::bigint, 2000, 10)
)
INSERT INTO app.plan_versions (
    plan_id, version, currency, price_minor, active_case_limit, member_limit, bonus_case_limit
)
SELECT p.id, 2, 'BDT', r.price_minor, r.active_case_limit, r.member_limit, NULL
FROM revised r
JOIN app.plans p ON p.code=r.code
WHERE p.kind='advocate' AND p.active;
