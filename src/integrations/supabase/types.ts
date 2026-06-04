export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      artifact_versions: {
        Row: {
          content_json: Json | null
          content_md: string | null
          created_at: string
          id: string
          kind: string
          project_id: string
          source: string | null
          tab: string
          title: string
          version: number
        }
        Insert: {
          content_json?: Json | null
          content_md?: string | null
          created_at?: string
          id?: string
          kind: string
          project_id: string
          source?: string | null
          tab: string
          title: string
          version: number
        }
        Update: {
          content_json?: Json | null
          content_md?: string | null
          created_at?: string
          id?: string
          kind?: string
          project_id?: string
          source?: string | null
          tab?: string
          title?: string
          version?: number
        }
        Relationships: []
      }
      artifacts: {
        Row: {
          content_json: Json | null
          content_md: string | null
          created_at: string
          id: string
          kind: string
          project_id: string
          tab: string
          title: string
        }
        Insert: {
          content_json?: Json | null
          content_md?: string | null
          created_at?: string
          id?: string
          kind: string
          project_id: string
          tab: string
          title: string
        }
        Update: {
          content_json?: Json | null
          content_md?: string | null
          created_at?: string
          id?: string
          kind?: string
          project_id?: string
          tab?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "artifacts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_audit_logs: {
        Row: {
          actor_id: string | null
          created_at: string
          event_type: string
          id: string
          payload: Json | null
          project_id: string
          run_id: string | null
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_type: string
          id?: string
          payload?: Json | null
          project_id: string
          run_id?: string | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_type?: string
          id?: string
          payload?: Json | null
          project_id?: string
          run_id?: string | null
        }
        Relationships: []
      }
      execution_metrics: {
        Row: {
          agent_count: number
          artifact_count: number
          created_at: string
          deployment_count: number
          estimated_cost: number
          id: string
          project_id: string
          run_id: string | null
          runtime_seconds: number
          tokens_used: number
          updated_at: string
        }
        Insert: {
          agent_count?: number
          artifact_count?: number
          created_at?: string
          deployment_count?: number
          estimated_cost?: number
          id?: string
          project_id: string
          run_id?: string | null
          runtime_seconds?: number
          tokens_used?: number
          updated_at?: string
        }
        Update: {
          agent_count?: number
          artifact_count?: number
          created_at?: string
          deployment_count?: number
          estimated_cost?: number
          id?: string
          project_id?: string
          run_id?: string | null
          runtime_seconds?: number
          tokens_used?: number
          updated_at?: string
        }
        Relationships: []
      }
      memories: {
        Row: {
          content: string
          created_at: string
          id: string
          kind: string
          pinned: boolean
          source_project_id: string | null
          tags: string[] | null
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          kind: string
          pinned?: boolean
          source_project_id?: string | null
          tags?: string[] | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          kind?: string
          pinned?: boolean
          source_project_id?: string | null
          tags?: string[] | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      opportunities: {
        Row: {
          created_at: string
          deadline: string | null
          description: string | null
          difficulty: string | null
          external_id: string
          id: string
          kind: string
          project_id: string | null
          raw: Json | null
          reward_usd: number | null
          score: number | null
          score_reason: string | null
          source: string
          status: string
          title: string
          updated_at: string
          url: string
          user_id: string
        }
        Insert: {
          created_at?: string
          deadline?: string | null
          description?: string | null
          difficulty?: string | null
          external_id: string
          id?: string
          kind?: string
          project_id?: string | null
          raw?: Json | null
          reward_usd?: number | null
          score?: number | null
          score_reason?: string | null
          source: string
          status?: string
          title: string
          updated_at?: string
          url: string
          user_id: string
        }
        Update: {
          created_at?: string
          deadline?: string | null
          description?: string | null
          difficulty?: string | null
          external_id?: string
          id?: string
          kind?: string
          project_id?: string | null
          raw?: Json | null
          reward_usd?: number | null
          score?: number | null
          score_reason?: string | null
          source?: string
          status?: string
          title?: string
          updated_at?: string
          url?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      project_agent_assignments: {
        Row: {
          changed_by: string | null
          created_at: string
          id: string
          new_agent: string
          old_agent: string | null
          project_id: string
          reason: string
          stage: string
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_agent: string
          old_agent?: string | null
          project_id: string
          reason?: string
          stage: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          id?: string
          new_agent?: string
          old_agent?: string | null
          project_id?: string
          reason?: string
          stage?: string
        }
        Relationships: []
      }
      project_members: {
        Row: {
          created_at: string
          project_id: string
          removed_at: string | null
          removed_by: string | null
          role: Database["public"]["Enums"]["project_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          project_id: string
          removed_at?: string | null
          removed_by?: string | null
          role?: Database["public"]["Enums"]["project_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          project_id?: string
          removed_at?: string | null
          removed_by?: string | null
          role?: Database["public"]["Enums"]["project_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_stage_snapshots: {
        Row: {
          agent: string | null
          artifact_snapshot: Json | null
          created_at: string
          id: string
          project_id: string
          reason: string
          run_snapshot: Json | null
          stage: string
          triggered_by: string | null
          version_snapshot: Json | null
        }
        Insert: {
          agent?: string | null
          artifact_snapshot?: Json | null
          created_at?: string
          id?: string
          project_id: string
          reason?: string
          run_snapshot?: Json | null
          stage: string
          triggered_by?: string | null
          version_snapshot?: Json | null
        }
        Update: {
          agent?: string | null
          artifact_snapshot?: Json | null
          created_at?: string
          id?: string
          project_id?: string
          reason?: string
          run_snapshot?: Json | null
          stage?: string
          triggered_by?: string | null
          version_snapshot?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "project_stage_snapshots_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          created_at: string
          github_repo_url: string | null
          id: string
          input_kind: Database["public"]["Enums"]["input_kind"]
          input_payload: string
          mode: string
          status: Database["public"]["Enums"]["project_status"]
          title: string
          type: Database["public"]["Enums"]["project_type"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          github_repo_url?: string | null
          id?: string
          input_kind?: Database["public"]["Enums"]["input_kind"]
          input_payload: string
          mode?: string
          status?: Database["public"]["Enums"]["project_status"]
          title: string
          type?: Database["public"]["Enums"]["project_type"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          github_repo_url?: string | null
          id?: string
          input_kind?: Database["public"]["Enums"]["input_kind"]
          input_payload?: string
          mode?: string
          status?: Database["public"]["Enums"]["project_status"]
          title?: string
          type?: Database["public"]["Enums"]["project_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      run_events: {
        Row: {
          agent: string | null
          created_at: string
          event: string
          id: string
          message: string | null
          project_id: string
          stage: string
        }
        Insert: {
          agent?: string | null
          created_at?: string
          event: string
          id?: string
          message?: string | null
          project_id: string
          stage: string
        }
        Update: {
          agent?: string | null
          created_at?: string
          event?: string
          id?: string
          message?: string | null
          project_id?: string
          stage?: string
        }
        Relationships: []
      }
      runs: {
        Row: {
          agent: string | null
          created_at: string
          error: string | null
          finished_at: string | null
          id: string
          project_id: string
          stage: Database["public"]["Enums"]["run_stage"]
          started_at: string | null
          status: Database["public"]["Enums"]["project_status"]
        }
        Insert: {
          agent?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          project_id: string
          stage: Database["public"]["Enums"]["run_stage"]
          started_at?: string | null
          status?: Database["public"]["Enums"]["project_status"]
        }
        Update: {
          agent?: string | null
          created_at?: string
          error?: string | null
          finished_at?: string | null
          id?: string
          project_id?: string
          stage?: Database["public"]["Enums"]["run_stage"]
          started_at?: string | null
          status?: Database["public"]["Enums"]["project_status"]
        }
        Relationships: [
          {
            foreignKeyName: "runs_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      uploads: {
        Row: {
          created_at: string
          extracted_meta: Json | null
          extracted_text: string | null
          id: string
          mime: string
          original_name: string
          path: string
          project_id: string | null
          size: number
          user_id: string
        }
        Insert: {
          created_at?: string
          extracted_meta?: Json | null
          extracted_text?: string | null
          id?: string
          mime: string
          original_name: string
          path: string
          project_id?: string | null
          size: number
          user_id: string
        }
        Update: {
          created_at?: string
          extracted_meta?: Json | null
          extracted_text?: string | null
          id?: string
          mime?: string
          original_name?: string
          path?: string
          project_id?: string | null
          size?: number
          user_id?: string
        }
        Relationships: []
      }
      user_credentials: {
        Row: {
          created_at: string
          kind: string
          meta: Json | null
          updated_at: string
          user_id: string
          value: string
        }
        Insert: {
          created_at?: string
          kind: string
          meta?: Json | null
          updated_at?: string
          user_id: string
          value: string
        }
        Update: {
          created_at?: string
          kind?: string
          meta?: Json | null
          updated_at?: string
          user_id?: string
          value?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_deploy_project: { Args: { _project: string }; Returns: boolean }
      can_edit_project: { Args: { _project: string }; Returns: boolean }
      can_manage_members: { Args: { _project: string }; Returns: boolean }
      can_publish_artifact: { Args: { _project: string }; Returns: boolean }
      can_push_github: { Args: { _project: string }; Returns: boolean }
      has_project_role: {
        Args: {
          _project: string
          _role: Database["public"]["Enums"]["project_role"]
          _user: string
        }
        Returns: boolean
      }
      is_project_member: {
        Args: { _project: string; _user: string }
        Returns: boolean
      }
      my_project_role: {
        Args: { _project: string }
        Returns: Database["public"]["Enums"]["project_role"]
      }
    }
    Enums: {
      input_kind:
        | "text"
        | "url"
        | "pdf"
        | "docx"
        | "image"
        | "github"
        | "brief"
        | "upload"
      project_role: "owner" | "editor" | "viewer"
      project_status: "pending" | "running" | "complete" | "failed" | "stale"
      project_type:
        | "bounty"
        | "hackathon"
        | "client"
        | "startup"
        | "content"
        | "code"
        | "auto"
      run_stage:
        | "ingest"
        | "research"
        | "strategy"
        | "code"
        | "content"
        | "audit"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      input_kind: [
        "text",
        "url",
        "pdf",
        "docx",
        "image",
        "github",
        "brief",
        "upload",
      ],
      project_role: ["owner", "editor", "viewer"],
      project_status: ["pending", "running", "complete", "failed", "stale"],
      project_type: [
        "bounty",
        "hackathon",
        "client",
        "startup",
        "content",
        "code",
        "auto",
      ],
      run_stage: ["ingest", "research", "strategy", "code", "content", "audit"],
    },
  },
} as const
