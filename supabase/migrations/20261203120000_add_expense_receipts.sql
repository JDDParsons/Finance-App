-- One receipt photo per expense. The photo is a file in a private Storage bucket;
-- the expense keeps its path, "<household_id>/<expense_id>/<random>.jpg".
ALTER TABLE "finance-app"."Budget_Hit"
  ADD COLUMN "receipt_path" text;

ALTER TABLE "finance-app"."Budget_Hit"
  ADD CONSTRAINT "budget_hit_receipt_path_check" CHECK (
    "receipt_path" IS NULL
    OR (
      "type" IS NOT DISTINCT FROM 'Expense'
      AND "household_id" IS NOT NULL
      AND starts_with("receipt_path", "household_id"::text || '/')
    )
  );

INSERT INTO "storage"."buckets" ("id", "name", "public", "file_size_limit", "allowed_mime_types")
VALUES ('receipts', 'receipts', false, 2097152, ARRAY['image/jpeg'])
ON CONFLICT ("id") DO NOTHING;

-- A household can only reach files in its own folder. There is no update policy:
-- a replaced photo is uploaded under a new name.
CREATE POLICY "Household members can read receipts" ON "storage"."objects"
FOR SELECT TO "authenticated"
USING ("bucket_id" = 'receipts' AND ("storage"."foldername"("name"))[1] = "public"."get_user_household_id"()::text);

CREATE POLICY "Household members can add receipts" ON "storage"."objects"
FOR INSERT TO "authenticated"
WITH CHECK ("bucket_id" = 'receipts' AND ("storage"."foldername"("name"))[1] = "public"."get_user_household_id"()::text);

CREATE POLICY "Household members can delete receipts" ON "storage"."objects"
FOR DELETE TO "authenticated"
USING ("bucket_id" = 'receipts' AND ("storage"."foldername"("name"))[1] = "public"."get_user_household_id"()::text);
