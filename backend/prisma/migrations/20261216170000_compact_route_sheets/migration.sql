BEGIN;

-- Only remove empty suffixes. Zero, false and whitespace are cell values.
WITH bounds AS (
  SELECT position, max(n) FILTER (WHERE NOT (cells <@ '["",null]'::jsonb)) AS last_row
  FROM "ExcelSheet"
  CROSS JOIN LATERAL jsonb_array_elements(aoa) WITH ORDINALITY AS r(cells, n)
  GROUP BY position
), changed AS (
  UPDATE "ExcelSheet" s
  SET aoa = COALESCE((
    SELECT jsonb_agg(cells ORDER BY n)
    FROM jsonb_array_elements(s.aoa) WITH ORDINALITY AS r(cells, n)
    WHERE n <= b.last_row
  ), '[]'::jsonb)
  FROM bounds b
  WHERE s.position = b.position AND jsonb_array_length(s.aoa) > COALESCE(b.last_row, 0)
  RETURNING s.position
)
UPDATE "ExcelRevision" SET version = version + 1 WHERE id = 1 AND EXISTS (SELECT FROM changed);

ALTER TABLE "ExcelSheet" ADD CONSTRAINT "ExcelSheet_compact_rows"
  CHECK (jsonb_typeof(aoa) = 'array' AND
    (jsonb_array_length(aoa) = 0 OR NOT ((aoa -> -1) <@ '["",null]'::jsonb)));

COMMIT;
