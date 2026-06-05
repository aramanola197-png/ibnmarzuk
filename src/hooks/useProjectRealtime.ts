import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useProjectRealtime(projectId: string | undefined, onChange: () => void) {
  useEffect(() => {
    if (!projectId) return;
    const channel = supabase
      .channel(`project:${projectId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "runs", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "artifact_versions", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "artifacts", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "run_events", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_stage_snapshots", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_members", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "execution_audit_logs", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "execution_metrics", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_agent_assignments", filter: `project_id=eq.${projectId}` },
        () => onChange(),
      )

      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "projects", filter: `id=eq.${projectId}` },
        () => onChange(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [projectId, onChange]);
}
