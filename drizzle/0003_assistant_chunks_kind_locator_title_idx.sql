DROP INDEX "assistant_chunks_kind_locator_idx";--> statement-breakpoint
CREATE UNIQUE INDEX "assistant_chunks_kind_locator_title_idx" ON "assistant_chunks" USING btree ("kind","locator","title");