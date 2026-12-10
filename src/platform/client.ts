import {isDemoWorkspace} from "./demo";
export {isDemoWorkspace} from "./demo";
import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          flowType: "pkce",
          detectSessionInUrl: true,
          persistSession: true,
          autoRefreshToken: true,
        },
      })
    : null;
export function client() {
  if (isDemoWorkspace()) throw new Error("Demo workspaces use sample data.");
  if (!supabase) throw new Error("YIC sign-in is not connected yet.");
  return supabase;
}
export const workspacePath = (path: string) =>
  isDemoWorkspace() ? "/preview" + path : path;
export async function rpc<T>(
  name: string,
  args: Record<string, unknown>,
): Promise<T> {
  if (isDemoWorkspace())
    return (await import("./preview-data")).previewRpc(
      name,
      args,
    ) as Promise<T>;
  const { data, error } = await client().rpc(name, args);
  if (error) throw error;
  return data as T;
}
export async function latestProject(teamId: string) {
  if (isDemoWorkspace())
    return (await import("./preview-data")).previewProject(teamId);
  const { data, error } = await client()
    .from("projects")
    .select("*")
    .eq("team_id", teamId)
    .single();
  if (error) throw error;
  return data;
}
export async function uploadPresentation(
  eventId: string,
  teamId: string,
  file: File,
) {
  if (isDemoWorkspace())
    return (await import("./preview-data")).previewUpload(file);
  const artifact = await rpc<{ id: string; path: string }>("prepare_artifact", {
    p_event: eventId,
    p_team: teamId,
    p_name: file.name,
    p_size: file.size,
  });
  const { error } = await client()
    .storage.from("presentations")
    .upload(artifact.path, file, {
      contentType: "application/pdf",
      upsert: false,
    });
  if (error) throw error;
  await rpc("register_artifact", { p_id: artifact.id });
  return artifact.id;
}
export async function presentationDownload(artifactId: string) {
  if (isDemoWorkspace())
    return (await import("./preview-data")).previewDownload(artifactId);
  const { data, error } = await client()
    .from("artifacts")
    .select("path")
    .eq("id", artifactId)
    .single();
  if (error) throw error;
  const signed = await client()
    .storage.from("presentations")
    .createSignedUrl(data.path, 120);
  if (signed.error) throw signed.error;
  return signed.data.signedUrl;
}
export const errorMessage = (e: unknown) =>
  e && typeof e === "object" && "message" in e
    ? String(e.message)
    : "Something went wrong. Please try again.";
export function clearRecovery(userId: string) {
  try {
    for (const key of Object.keys(localStorage))
      if (
        key.startsWith(`yic-review:${userId}:`) ||
        key.startsWith(`yic-project:${userId}:`)
      )
        localStorage.removeItem(key);
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
}
