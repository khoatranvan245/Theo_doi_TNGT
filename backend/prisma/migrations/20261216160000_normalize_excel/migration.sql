BEGIN;

-- CreateTable
CREATE TABLE "ExcelRevision" (
    "id" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExcelRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Route" (
    "name" TEXT NOT NULL,

    CONSTRAINT "Route_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "RouteSegment" (
    "position" INTEGER NOT NULL,
    "route" TEXT NOT NULL,
    "road" TEXT,
    "office" TEXT,
    "kmFrom" DOUBLE PRECISION,
    "kmTo" DOUBLE PRECISION,
    "len" DOUBLE PRECISION,
    "mgmt" TEXT,
    "project" TEXT,
    "extra" JSONB NOT NULL,

    CONSTRAINT "RouteSegment_pkey" PRIMARY KEY ("position")
);

-- CreateTable
CREATE TABLE "DeletedRoute" (
    "position" INTEGER NOT NULL,
    "key" TEXT NOT NULL,

    CONSTRAINT "DeletedRoute_pkey" PRIMARY KEY ("position")
);

-- CreateTable
CREATE TABLE "Company" (
    "position" INTEGER NOT NULL,
    "office" TEXT,
    "short" TEXT,
    "name" TEXT,
    "extra" JSONB NOT NULL,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("position")
);

-- CreateTable
CREATE TABLE "MonthlyReport" (
    "position" INTEGER NOT NULL,
    "key" TEXT,
    "office" TEXT,
    "start" TEXT,
    "end" TEXT,
    "label" TEXT,
    "file" TEXT,
    "sheet" TEXT,
    "deaths" INTEGER,
    "injured" INTEGER,
    "extra" JSONB NOT NULL,

    CONSTRAINT "MonthlyReport_pkey" PRIMARY KEY ("position")
);

-- CreateTable
CREATE TABLE "ExcelSheet" (
    "position" INTEGER NOT NULL,
    "key" TEXT,
    "name" TEXT,
    "file" TEXT,
    "office" TEXT,
    "headerRow" INTEGER,
    "aoa" JSONB NOT NULL,
    "extra" JSONB NOT NULL,

    CONSTRAINT "ExcelSheet_pkey" PRIMARY KEY ("position")
);

-- CreateTable
CREATE TABLE "ExcelColumnMapping" (
    "key" TEXT NOT NULL,
    "columns" JSONB NOT NULL,

    CONSTRAINT "ExcelColumnMapping_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "ExcelImport" (
    "id" SERIAL NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "files" TEXT[],
    "userId" TEXT,
    "revision" INTEGER NOT NULL,
    "incidentCount" INTEGER NOT NULL,
    "collections" TEXT[],

    CONSTRAINT "ExcelImport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RouteSegment_route_office_kmFrom_idx" ON "RouteSegment"("route", "office", "kmFrom");

-- CreateIndex
CREATE INDEX "Company_office_short_idx" ON "Company"("office", "short");

-- CreateIndex
CREATE INDEX "MonthlyReport_office_start_idx" ON "MonthlyReport"("office", "start");

-- CreateIndex
CREATE INDEX "ExcelSheet_office_file_idx" ON "ExcelSheet"("office", "file");

-- CreateIndex
CREATE INDEX "ExcelImport_importedAt_idx" ON "ExcelImport"("importedAt");

-- AddForeignKey
ALTER TABLE "RouteSegment" ADD CONSTRAINT "RouteSegment_route_fkey" FOREIGN KEY ("route") REFERENCES "Route"("name") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Preserve the original primary snapshot for recovery. Settings and handling
-- have their own rows and must never be interpreted as workbook data.
LOCK TABLE "ExcelImportState" IN SHARE MODE;
CREATE TEMP TABLE legacy_excel ON COMMIT DROP AS
SELECT "data" FROM "ExcelImportState" WHERE "id" = 'primary';

INSERT INTO "ExcelRevision" ("id", "version") VALUES (1, 0);

INSERT INTO "Route" ("name")
SELECT DISTINCT item->>'route'
FROM legacy_excel, jsonb_array_elements(data->'routeReg') AS item;

INSERT INTO "RouteSegment" ("position", "route", "road", "office", "kmFrom", "kmTo", "len", "mgmt", "project", "extra")
SELECT ord - 1,
  item->>'route',
  item->>'road',
  item->>'office',
  (item->>'kmFrom')::double precision,
  (item->>'kmTo')::double precision,
  (item->>'len')::double precision,
  item->>'mgmt',
  item->>'project',
  item - ARRAY(SELECT k FROM unnest(ARRAY['route', 'road', 'office', 'kmFrom', 'kmTo', 'len', 'mgmt', 'project']) AS k WHERE item->k <> 'null'::jsonb)
FROM legacy_excel, jsonb_array_elements(data->'routeReg') WITH ORDINALITY AS rows(item, ord);

INSERT INTO "Company" ("position", "office", "short", "name", "extra")
SELECT ord - 1,
  item->>'office',
  item->>'short',
  item->>'name',
  item - ARRAY(SELECT k FROM unnest(ARRAY['office', 'short', 'name']) AS k WHERE item->k <> 'null'::jsonb)
FROM legacy_excel, jsonb_array_elements(data->'companies') WITH ORDINALITY AS rows(item, ord);

INSERT INTO "MonthlyReport" ("position", "key", "office", "start", "end", "label", "file", "sheet", "deaths", "injured", "extra")
SELECT ord - 1,
  item->>'key',
  item->>'office',
  item->>'start',
  item->>'end',
  item->>'label',
  item->>'file',
  item->>'sheet',
  (item->>'deaths')::integer,
  (item->>'injured')::integer,
  item - ARRAY(SELECT k FROM unnest(ARRAY['key', 'office', 'start', 'end', 'label', 'file', 'sheet', 'deaths', 'injured']) AS k WHERE item->k <> 'null'::jsonb)
FROM legacy_excel, jsonb_array_elements(data->'reports') WITH ORDINALITY AS rows(item, ord);

INSERT INTO "ExcelSheet" ("position", "key", "name", "file", "office", "headerRow", "aoa", "extra")
SELECT ord - 1,
  item->>'key',
  item->>'name',
  item->>'file',
  item->>'office',
  (item->>'headerRow')::integer,
  item->'aoa',
  item - ARRAY(SELECT k FROM unnest(ARRAY['key', 'name', 'file', 'office', 'headerRow', 'aoa']) AS k WHERE item->k <> 'null'::jsonb)
FROM legacy_excel, jsonb_array_elements(data->'routeSheets') WITH ORDINALITY AS rows(item, ord);

INSERT INTO "DeletedRoute" ("position", "key")
SELECT ord - 1, item
FROM legacy_excel, jsonb_array_elements_text(data->'regDel') WITH ORDINALITY AS rows(item, ord);

INSERT INTO "ExcelColumnMapping" ("key", "columns")
SELECT key, value FROM legacy_excel, jsonb_each(data->'routeMap');

COMMIT;
