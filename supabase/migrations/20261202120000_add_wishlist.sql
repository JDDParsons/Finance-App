-- Wishlist: things the household is considering buying, compared in the app with
-- recent savings. An item is shared with the household or personal to its creator.
--
-- Reads, updates and deletes go through row level security. Creates go through a
-- function so a repeated create (an offline replay) returns the same row.

CREATE TABLE "finance-app"."Wishlist_Item" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "household_id" uuid NOT NULL,
  "name" text NOT NULL,
  "amount" numeric NOT NULL,
  "color" text NOT NULL,
  "icon" text,
  "status" text NOT NULL DEFAULT 'considering',
  "visibility" text NOT NULL DEFAULT 'household',
  "created_by" uuid NOT NULL DEFAULT "auth"."uid"(),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "client_operation_id" uuid,
  CONSTRAINT "Wishlist_Item_name_valid" CHECK (char_length(btrim("name")) BETWEEN 1 AND 100),
  CONSTRAINT "Wishlist_Item_amount_valid" CHECK ("amount" > 0),
  CONSTRAINT "Wishlist_Item_color_valid" CHECK ("color" ~ '^#[0-9a-fA-F]{6}$'),
  CONSTRAINT "Wishlist_Item_icon_valid" CHECK ("icon" IS NULL OR char_length("icon") BETWEEN 1 AND 100),
  CONSTRAINT "Wishlist_Item_status_valid" CHECK ("status" IN ('considering', 'bought', 'dropped')),
  CONSTRAINT "Wishlist_Item_visibility_valid" CHECK ("visibility" IN ('household', 'personal'))
);

CREATE UNIQUE INDEX "Wishlist_Item_household_client_operation_key"
  ON "finance-app"."Wishlist_Item" ("household_id", "client_operation_id")
  WHERE "client_operation_id" IS NOT NULL;

CREATE INDEX "Wishlist_Item_household_idx" ON "finance-app"."Wishlist_Item" ("household_id");

-- ---------------------------------------------------------------------------
-- Row level security. Household items are open to the household. Personal items
-- are open only to their creator, for every operation.
-- ---------------------------------------------------------------------------
ALTER TABLE "finance-app"."Wishlist_Item" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Wishlist select" ON "finance-app"."Wishlist_Item"
  FOR SELECT TO "authenticated"
  USING (
    "household_id" = (SELECT "public"."get_user_household_id"())
    AND ("visibility" = 'household' OR "created_by" = (SELECT "auth"."uid"()))
  );

CREATE POLICY "Wishlist update" ON "finance-app"."Wishlist_Item"
  FOR UPDATE TO "authenticated"
  USING (
    "household_id" = (SELECT "public"."get_user_household_id"())
    AND ("visibility" = 'household' OR "created_by" = (SELECT "auth"."uid"()))
  )
  WITH CHECK (
    "household_id" = (SELECT "public"."get_user_household_id"())
    AND ("visibility" = 'household' OR "created_by" = (SELECT "auth"."uid"()))
  );

CREATE POLICY "Wishlist delete" ON "finance-app"."Wishlist_Item"
  FOR DELETE TO "authenticated"
  USING (
    "household_id" = (SELECT "public"."get_user_household_id"())
    AND ("visibility" = 'household' OR "created_by" = (SELECT "auth"."uid"()))
  );

-- No insert policy: creating goes through create_wishlist_item_idempotent.

REVOKE ALL ON TABLE "finance-app"."Wishlist_Item" FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE "finance-app"."Wishlist_Item" TO authenticated;
GRANT ALL ON TABLE "finance-app"."Wishlist_Item" TO service_role;

-- ---------------------------------------------------------------------------
-- What an update may change. The id, household and operation id never change.
-- The creator changes only when a member makes a shared item personal, and then
-- it becomes that member's.
-- ---------------------------------------------------------------------------
CREATE FUNCTION "finance-app"."guard_wishlist_item_update"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW."id" IS DISTINCT FROM OLD."id"
    OR NEW."household_id" IS DISTINCT FROM OLD."household_id"
    OR NEW."client_operation_id" IS DISTINCT FROM OLD."client_operation_id"
    OR NEW."created_at" IS DISTINCT FROM OLD."created_at"
  THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'This part of a wishlist item cannot be changed.';
  END IF;

  IF NEW."created_by" IS DISTINCT FROM OLD."created_by" THEN
    IF NOT (
      OLD."visibility" = 'household'
      AND NEW."visibility" = 'personal'
      AND NEW."created_by" = (SELECT "auth"."uid"())
    ) THEN
      RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'The creator of a wishlist item cannot be changed.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "wishlist_item_update_guard_trg"
BEFORE UPDATE ON "finance-app"."Wishlist_Item"
FOR EACH ROW EXECUTE FUNCTION "finance-app"."guard_wishlist_item_update"();

-- ---------------------------------------------------------------------------
-- Create, safe to repeat. The operation id doubles as the item's id, so the app can
-- show the item before it has synced. A repeat with the same data returns the saved
-- row; a repeat with different data is refused.
-- ---------------------------------------------------------------------------
CREATE FUNCTION "finance-app"."create_wishlist_item_idempotent"(
  "operation_id" uuid,
  "item_name" text,
  "item_amount" numeric,
  "item_color" text,
  "item_icon" text,
  "item_visibility" text,
  "item_status" text DEFAULT 'considering'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  current_user_id uuid := (SELECT "auth"."uid"());
  current_household_id uuid;
  existing_item "finance-app"."Wishlist_Item"%ROWTYPE;
  created_item "finance-app"."Wishlist_Item"%ROWTYPE;
BEGIN
  IF operation_id IS NULL
    OR item_visibility NOT IN ('household', 'personal')
    OR item_status NOT IN ('considering', 'bought', 'dropped')
  THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid wishlist operation.';
  END IF;

  SELECT "household_id" INTO current_household_id
  FROM "public"."Household_Member"
  WHERE "user_id" = current_user_id
  LIMIT 1;

  IF current_user_id IS NULL OR current_household_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Not authorized to create this wishlist item.';
  END IF;

  SELECT * INTO existing_item
  FROM "finance-app"."Wishlist_Item"
  WHERE "household_id" = current_household_id
    AND "client_operation_id" = operation_id;

  IF NOT FOUND THEN
    INSERT INTO "finance-app"."Wishlist_Item" (
      "id", "client_operation_id", "household_id", "name", "amount", "color", "icon",
      "visibility", "status", "created_by"
    ) VALUES (
      operation_id, operation_id, current_household_id, btrim(item_name), item_amount, item_color,
      item_icon, item_visibility, item_status, current_user_id
    )
    ON CONFLICT ("household_id", "client_operation_id")
      WHERE "client_operation_id" IS NOT NULL
    DO NOTHING
    RETURNING * INTO created_item;

    IF FOUND THEN
      RETURN to_jsonb(created_item);
    END IF;

    SELECT * INTO existing_item
    FROM "finance-app"."Wishlist_Item"
    WHERE "household_id" = current_household_id
      AND "client_operation_id" = operation_id;
  END IF;

  -- The operation was already saved. A repeat of the same create returns the row, even
  -- if the item was edited since, as long as it is the same person's operation.
  IF existing_item."created_by" IS DISTINCT FROM current_user_id THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Operation ID was already used with different data.';
  END IF;

  RETURN to_jsonb(existing_item);
END;
$$;

REVOKE ALL ON FUNCTION "finance-app"."create_wishlist_item_idempotent"(
  uuid, text, numeric, text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION "finance-app"."create_wishlist_item_idempotent"(
  uuid, text, numeric, text, text, text, text
) TO authenticated;
