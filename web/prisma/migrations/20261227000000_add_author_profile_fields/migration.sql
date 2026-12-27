-- Verified contributor-profile fields on Author.
-- All nullable (except the permission flag, which defaults to the current
-- behaviour of showing affiliation). Additive and non-destructive.
ALTER TABLE "Author" ADD COLUMN "website" TEXT;
ALTER TABLE "Author" ADD COLUMN "orcid" TEXT;
ALTER TABLE "Author" ADD COLUMN "credentials" TEXT;
ALTER TABLE "Author" ADD COLUMN "researchInterests" TEXT;
ALTER TABLE "Author" ADD COLUMN "affiliationPublic" BOOLEAN NOT NULL DEFAULT true;
