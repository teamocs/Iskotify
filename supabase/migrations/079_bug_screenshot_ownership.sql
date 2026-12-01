-- Migration 079: Scope authenticated bug-report screenshots to `<auth.uid()>/`
-- Prevents a signed-in user from referencing another user's flat screenshot
-- filename in `app_bug_reports.image_url` and having `/api/account/delete`
-- remove it via the service-role storage client.
--
-- Apply to production BEFORE deploying the updated mobile client (`appFeedback.ts`)
-- so signed-in uploads to `<uid>/<ts>-<rand>.<ext>` are permitted by storage RLS.
-- Note: `storage.objects` is owned by `supabase_storage_admin` (same as migration 074).

ALTER POLICY app_bug_reports_upload ON storage.objects
  WITH CHECK (
    bucket_id = 'app-bug-reports'
    AND (
      (
        (select auth.uid()) IS NOT NULL
        AND name ~ ('^' || (select auth.uid())::text || '/[0-9]{13}-[a-z0-9]{1,8}\.(png|jpg|webp|heic)$')
      )
      OR (
        (select auth.uid()) IS NULL
        AND name ~ '^[0-9]{13}-[a-z0-9]{1,8}\.(png|jpg|webp|heic)$'
      )
    )
  );

ALTER POLICY app_bug_reports_insert ON public.app_bug_reports
  WITH CHECK (
    status = 'new'
    AND (
      (
        user_id IS NULL
        AND (image_url IS NULL OR image_url ~ '^[0-9]{13}-[a-z0-9]{1,8}\.(png|jpg|webp|heic)$')
      )
      OR (
        user_id = (select auth.uid())
        AND (
          image_url IS NULL
          OR image_url ~ ('^' || (select auth.uid())::text || '/[0-9]{13}-[a-z0-9]{1,8}\.(png|jpg|webp|heic)$')
        )
      )
    )
  );
