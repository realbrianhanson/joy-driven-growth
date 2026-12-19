import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "./use-workspace";
import type { Database } from "@/integrations/supabase/types";
import { requireChanged } from "@/lib/writes";

type Form = Database["public"]["Tables"]["forms"]["Row"];
type FormInsert = Database["public"]["Tables"]["forms"]["Insert"];
type FormUpdate = Database["public"]["Tables"]["forms"]["Update"];

export const useForms = () => {
  const { workspaceOwnerId } = useWorkspace();

  return useQuery({
    queryKey: ["forms", workspaceOwnerId],
    queryFn: async () => {
      if (!workspaceOwnerId) return [];
      const { data, error } = await supabase
        .from("forms")
        .select("*")
        .eq("user_id", workspaceOwnerId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Form[];
    },
    enabled: !!workspaceOwnerId,
  });
};

export const useForm = (id: string) => {
  const { workspaceOwnerId } = useWorkspace();
  return useQuery({
    queryKey: ["form", workspaceOwnerId, id],
    queryFn: async () => {
      // Published forms are readable by everyone. Only open this workspace's records in the editor.
      const { data, error } = await supabase
        .from("forms")
        .select("*")
        .eq("id", id)
        .eq("user_id", workspaceOwnerId!)
        .single();
      if (error) throw error;
      return data as Form;
    },
    enabled: !!id && !!workspaceOwnerId,
  });
};

export const useFormBySlug = (slug: string) => {
  return useQuery({
    queryKey: ["form-slug", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("forms")
        .select(
          "id, slug, name, logo_url, primary_color, welcome_title, welcome_message, thank_you_title, thank_you_message, incentive_enabled, incentive_type, incentive_value, custom_questions, require_photo, require_rating, collect_text, collect_audio, collect_video, is_published"
        )
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!slug,
    staleTime: 0,
  });
};

// Populate the new/edited record immediately so sharing never waits for a second round trip.
// A slug may have changed and a paused link must no longer resolve from cache.
function useFormCache() {
  const client = useQueryClient();
  return (owner: string, id: string, saved?: Form) => {
    const listKey = ["forms", owner];
    const detailKey = ["form", owner, id];
    client.setQueryData<Form[]>(listKey, (records) => {
      if (!records) return records;
      if (!saved) return records.filter((f) => f.id !== id);
      if (!records.some((f) => f.id === id)) return [saved, ...records];
      return records.map((f) => f.id === id ? saved : f);
    });
    if (saved) client.setQueryData(detailKey, saved);
    else client.removeQueries({ queryKey: detailKey });
    for (const queryKey of [listKey, ["form-slug"], ["form-owner-company"], ["form-questions", id], ["dashboard-stats", owner]]) {
      void client.invalidateQueries({ queryKey });
    }
  };
}

export const useCreateForm = () => {
  const { workspaceOwnerId, canEdit } = useWorkspace();
  const refresh = useFormCache();
  return useMutation({
    mutationFn: async (form: Omit<FormInsert, "user_id">) => {
      if (!workspaceOwnerId || !canEdit) throw new Error("Form editing unavailable");
      const { data, error } = await supabase
        .from("forms")
        .insert({ ...form, user_id: workspaceOwnerId })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => refresh(data.user_id, data.id, data),
  });
};

export const useUpdateForm = () => {
  const { workspaceOwnerId, canEdit } = useWorkspace();
  const refresh = useFormCache();
  return useMutation({
    mutationFn: async ({ id, ...updates }: Omit<FormUpdate, "user_id"> & { id: string }) => {
      if (!workspaceOwnerId || !canEdit) throw new Error("Form editing unavailable");
      const { data, error } = await supabase
        .from("forms")
        .update(updates)
        .eq("id", id)
        .eq("user_id", workspaceOwnerId)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => refresh(data.user_id, data.id, data),
  });
};

export const useDeleteForm = () => {
  const { workspaceOwnerId, isOwner } = useWorkspace();
  const refresh = useFormCache();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!workspaceOwnerId || !isOwner) throw new Error("Only the owner can delete forms");
      const { error, count } = await supabase.from("forms").delete({ count: "exact" }).eq("id", id).eq("user_id", workspaceOwnerId);
      if (error) throw error;
      requireChanged(count);
      return workspaceOwnerId;
    },
    onSuccess: (owner, id) => refresh(owner, id),
  });
};
