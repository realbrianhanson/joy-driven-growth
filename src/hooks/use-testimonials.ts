import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "./use-workspace";
import type { Database } from "@/integrations/supabase/types";
import type { ImportRow, TestimonialRow, TestimonialStatus } from "@/lib/testimonial";
import type { DisplayPreference } from "@/lib/consent";
import { requireChanged } from "@/lib/writes";

type TestimonialInsert = Database["public"]["Tables"]["testimonials"]["Insert"];
type TestimonialUpdate = Database["public"]["Tables"]["testimonials"]["Update"];

/** The API returns at most this many rows in one request. */
export const TESTIMONIAL_PAGE_LIMIT = 1000;

/**
 * Every testimonial in the workspace, newest first. Search, tabs and sorting
 * run in the browser on this one list, so typing in the search box never
 * waits on the network.
 */
export const useTestimonials = () => {
  const { workspaceOwnerId, isLoading } = useWorkspace();

  return useQuery({
    queryKey: ["testimonials", workspaceOwnerId, "list"],
    enabled: !!workspaceOwnerId && !isLoading,
    queryFn: async ({ signal }): Promise<TestimonialRow[]> => {
      // Continue past the API's 1,000-row cap so exports, search and old links still work.
      const rows = new Map<string, TestimonialRow>();
      for (let offset = 0; ; offset += TESTIMONIAL_PAGE_LIMIT) {
        const { data, error } = await supabase
          .from("testimonials")
          .select("*")
          .eq("user_id", workspaceOwnerId!)
          .order("created_at", { ascending: false })
          .order("id", { ascending: false })
          .range(offset, offset + TESTIMONIAL_PAGE_LIMIT - 1)
          .abortSignal(signal);
        if (error) throw error;
        const previous = rows.size;
        for (const row of data ?? []) rows.set(row.id, row);
        if (!data || data.length < TESTIMONIAL_PAGE_LIMIT || previous === rows.size) break;
      }
      return Array.from(rows.values());
    },
  });
};

function useInvalidateTestimonials() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
    // Keep queue controls disabled until the next review reflects the write.
    return queryClient.invalidateQueries({ queryKey: ["testimonials"] });
  };
}

export const useUpdateTestimonial = () => {
  const invalidate = useInvalidateTestimonials();
  return useMutation({
    mutationFn: async ({ id, ...updates }: TestimonialUpdate & { id: string }) => {
      const { data, error } = await supabase.from("testimonials").update(updates).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
};

/** Keep PostgREST id lists within URL limits and report the actual number updated. */
async function runBatches(ids: string[], run: (batch: string[]) => Promise<number>) {
  let changed = 0;
  for (let start = 0; start < ids.length; start += 75) {
    try {
      changed += await run(ids.slice(start, start + 75));
    } catch (error) {
      if (!changed) throw error;
      break;
    }
  }
  return requireChanged(changed) ?? 0;
}

/** Approve, reject or move back to review. Works on one testimonial or many. */
export const useSetTestimonialStatus = () => {
  const invalidate = useInvalidateTestimonials();
  return useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: TestimonialStatus }) => {
      if (ids.length === 0) return 0;
      const approvedAt = status === "approved" ? new Date().toISOString() : null;
      return runBatches(ids, async (batch) => {
        const request = supabase.from("testimonials")
          .update({ status, approved_at: approvedAt }, { count: "exact" })
          .in("id", batch);
        if (status === "approved") request.eq("consent_given", true);
        const { error, count } = await request;
        if (error) throw error;
        return count ?? 0;
      });
    },
    onSuccess: invalidate,
  });
};

export const useDeleteTestimonials = () => {
  const invalidate = useInvalidateTestimonials();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0) return 0;
      return runBatches(ids, async (batch) => {
        const { error, count } = await supabase.from("testimonials").delete({ count: "exact" }).in("id", batch);
        if (error) throw error;
        return count ?? 0;
      });
    },
    onSuccess: () => { void invalidate(); },
  });
};

export interface ManualTestimonial {
  author_name: string;
  author_title?: string | null;
  author_company?: string | null;
  author_email?: string | null;
  content?: string | null;
  rating?: number | null;
  type?: "text" | "video" | "audio";
  video_url?: string | null;
  audio_url?: string | null;
  display_preference?: DisplayPreference;
}

const OWNER_CONSENT_TEXT = "Permission to publish confirmed by the person who added this testimonial.";

/** Add a testimonial the owner already has. It is saved as approved, with the owner's confirmation of permission. */
export const useAddTestimonial = () => {
  const { workspaceOwnerId } = useWorkspace();
  const invalidate = useInvalidateTestimonials();
  return useMutation({
    mutationFn: async (input: ManualTestimonial) => {
      if (!workspaceOwnerId) throw new Error("Your workspace is still loading. Try again in a moment.");
      const now = new Date().toISOString();
      const row: TestimonialInsert = {
        user_id: workspaceOwnerId,
        author_name: input.author_name.trim(),
        author_title: input.author_title?.trim() || null,
        author_company: input.author_company?.trim() || null,
        author_email: input.author_email?.trim() || null,
        content: input.content?.trim() || null,
        rating: input.rating ?? null,
        type: input.type ?? "text",
        video_url: input.video_url ?? null,
        audio_url: input.audio_url ?? null,
        source: "manual",
        display_preference: input.display_preference ?? "full",
        status: "approved",
        approved_at: now,
        consent_given: true,
        consent_text: OWNER_CONSENT_TEXT,
        consent_timestamp: now,
      };
      const { data, error } = await supabase.from("testimonials").insert(row).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: invalidate,
  });
};

/** Insert imported rows in batches, so one bad batch does not lose the rest. */
export const useImportTestimonials = () => {
  const { workspaceOwnerId } = useWorkspace();
  const invalidate = useInvalidateTestimonials();
  return useMutation({
    mutationFn: async (rows: ImportRow[]) => {
      if (!workspaceOwnerId) throw new Error("Your workspace is still loading. Try again in a moment.");
      const now = new Date().toISOString();
      const payload: TestimonialInsert[] = rows.map((r) => ({
        user_id: workspaceOwnerId,
        author_name: r.author_name,
        author_title: r.author_title,
        author_company: r.author_company,
        author_email: r.author_email,
        content: r.content,
        rating: r.rating,
        type: "text",
        source: "import",
        status: "approved",
        approved_at: now,
        consent_given: true,
        consent_text: OWNER_CONSENT_TEXT,
        consent_timestamp: now,
      }));

      let imported = 0;
      let failed = 0;
      for (let i = 0; i < payload.length; i += 100) {
        const batch = payload.slice(i, i + 100);
        const { error } = await supabase.from("testimonials").insert(batch);
        if (error) failed += batch.length;
        else imported += batch.length;
      }
      if (imported === 0) throw new Error("None of the rows could be saved. Check the file and try again.");
      return { imported, failed };
    },
    onSuccess: invalidate,
  });
};

export interface RevenueEvent {
  id: string;
  amount: number;
  currency: string | null;
  created_at: string;
  source: string | null;
  metadata: Record<string, unknown> | null;
}

/** Sales logged against one testimonial. */
export const useTestimonialSales = (testimonialId: string | null) =>
  useQuery({
    queryKey: ["testimonials", "sales", testimonialId],
    enabled: !!testimonialId,
    queryFn: async (): Promise<RevenueEvent[]> => {
      const { data, error } = await supabase
        .from("revenue_events")
        .select("id, amount, currency, created_at, source, metadata")
        .eq("testimonial_id", testimonialId!)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as RevenueEvent[];
    },
  });

/** Record a sale that a testimonial helped close. */
export const useLogSale = () => {
  const { workspaceOwnerId } = useWorkspace();
  const invalidate = useInvalidateTestimonials();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ testimonialId, amount, note }: { testimonialId: string; amount: number; note?: string }) => {
      const { data, error } = await supabase.functions.invoke("track-revenue", {
        body: {
          testimonial_id: testimonialId,
          amount,
          source: "manual",
          workspace_owner_id: workspaceOwnerId ?? undefined,
          metadata: note?.trim() ? { note: note.trim().slice(0, 300) } : {},
        },
      });
      if (error) throw error;
      const failure = (data as { error?: string } | null)?.error;
      if (failure) throw new Error(failure);
      return data;
    },
    onSuccess: () => {
      invalidate();
      void queryClient.invalidateQueries({ queryKey: ["analytics"] });
    },
  });
};
