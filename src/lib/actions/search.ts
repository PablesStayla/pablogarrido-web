"use server";

import { adminSearch } from "@/lib/data";

export async function searchAdmin(query: string) {
  return adminSearch(query);
}
