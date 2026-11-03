CREATE TABLE "WebsitePage" (
  "slug" TEXT NOT NULL PRIMARY KEY,
  "draft" JSONB NOT NULL,
  "published" JSONB NOT NULL,
  "previous" JSONB,
  "version" INTEGER NOT NULL DEFAULT 1,
  "publishedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE TABLE "WebsiteMedia" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "url" TEXT NOT NULL,
  "key" TEXT,
  "fileName" TEXT NOT NULL,
  "width" INTEGER NOT NULL,
  "height" INTEGER NOT NULL,
  "byteSize" INTEGER NOT NULL,
  "altEn" TEXT NOT NULL,
  "altUr" TEXT NOT NULL,
  "managed" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deletedAt" TIMESTAMP(3)
);
CREATE UNIQUE INDEX "WebsiteMedia_url_key" ON "WebsiteMedia"("url");
CREATE UNIQUE INDEX "WebsiteMedia_key_key" ON "WebsiteMedia"("key");
