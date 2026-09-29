export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      admin_ai_change_sets: {
        Row: {
          applied_at: string | null;
          approved_at: string | null;
          branch_name: string | null;
          commit_sha: string | null;
          compare_url: string | null;
          conversation_id: string | null;
          created_at: string;
          id: string;
          prompt: string;
          risk: string;
          status: string;
          summary: string | null;
          title: string;
          updated_at: string;
        };
        Insert: {
          applied_at?: string | null;
          approved_at?: string | null;
          branch_name?: string | null;
          commit_sha?: string | null;
          compare_url?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          id?: string;
          prompt: string;
          risk?: string;
          status?: string;
          summary?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          applied_at?: string | null;
          approved_at?: string | null;
          branch_name?: string | null;
          commit_sha?: string | null;
          compare_url?: string | null;
          conversation_id?: string | null;
          created_at?: string;
          id?: string;
          prompt?: string;
          risk?: string;
          status?: string;
          summary?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_ai_change_sets_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "admin_ai_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_ai_check_runs: {
        Row: {
          change_set_id: string | null;
          details: Json;
          external_url: string | null;
          finished_at: string | null;
          id: string;
          kind: string;
          started_at: string;
          status: string;
          summary: string | null;
        };
        Insert: {
          change_set_id?: string | null;
          details?: Json;
          external_url?: string | null;
          finished_at?: string | null;
          id?: string;
          kind: string;
          started_at?: string;
          status: string;
          summary?: string | null;
        };
        Update: {
          change_set_id?: string | null;
          details?: Json;
          external_url?: string | null;
          finished_at?: string | null;
          id?: string;
          kind?: string;
          started_at?: string;
          status?: string;
          summary?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "admin_ai_check_runs_change_set_id_fkey";
            columns: ["change_set_id"];
            isOneToOne: false;
            referencedRelation: "admin_ai_change_sets";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_ai_conversations: {
        Row: {
          archived_at: string | null;
          created_at: string;
          id: string;
          status: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_ai_file_changes: {
        Row: {
          action: string;
          change_set_id: string;
          created_at: string;
          id: string;
          new_content: string | null;
          old_content: string | null;
          path: string;
          reason: string | null;
          risk: string;
          selected: boolean;
          validation: Json;
        };
        Insert: {
          action?: string;
          change_set_id: string;
          created_at?: string;
          id?: string;
          new_content?: string | null;
          old_content?: string | null;
          path: string;
          reason?: string | null;
          risk?: string;
          selected?: boolean;
          validation?: Json;
        };
        Update: {
          action?: string;
          change_set_id?: string;
          created_at?: string;
          id?: string;
          new_content?: string | null;
          old_content?: string | null;
          path?: string;
          reason?: string | null;
          risk?: string;
          selected?: boolean;
          validation?: Json;
        };
        Relationships: [
          {
            foreignKeyName: "admin_ai_file_changes_change_set_id_fkey";
            columns: ["change_set_id"];
            isOneToOne: false;
            referencedRelation: "admin_ai_change_sets";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_ai_messages: {
        Row: {
          content: string;
          conversation_id: string;
          created_at: string;
          id: string;
          metadata: Json;
          model: string | null;
          parts: Json;
          provider: string | null;
          role: string;
        };
        Insert: {
          content?: string;
          conversation_id: string;
          created_at?: string;
          id?: string;
          metadata?: Json;
          model?: string | null;
          parts?: Json;
          provider?: string | null;
          role: string;
        };
        Update: {
          content?: string;
          conversation_id?: string;
          created_at?: string;
          id?: string;
          metadata?: Json;
          model?: string | null;
          parts?: Json;
          provider?: string | null;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "admin_ai_messages_conversation_id_fkey";
            columns: ["conversation_id"];
            isOneToOne: false;
            referencedRelation: "admin_ai_conversations";
            referencedColumns: ["id"];
          },
        ];
      };
      admin_ai_prompt_versions: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          name: string;
          prompt: string;
          scope: string;
          version: number;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name: string;
          prompt: string;
          scope: string;
          version: number;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name?: string;
          prompt?: string;
          scope?: string;
          version?: number;
        };
        Relationships: [];
      };
      admin_change_log: {
        Row: {
          category: string | null;
          created_at: string;
          id: string;
          new_value: string | null;
          old_value: string | null;
          prompt: string | null;
          reason: string | null;
          reverted: boolean;
          risk: string | null;
          summary: string | null;
          target: string;
          tool: string;
          updated_at: string;
        };
        Insert: {
          category?: string | null;
          created_at?: string;
          id?: string;
          new_value?: string | null;
          old_value?: string | null;
          prompt?: string | null;
          reason?: string | null;
          reverted?: boolean;
          risk?: string | null;
          summary?: string | null;
          target: string;
          tool: string;
          updated_at?: string;
        };
        Update: {
          category?: string | null;
          created_at?: string;
          id?: string;
          new_value?: string | null;
          old_value?: string | null;
          prompt?: string | null;
          reason?: string | null;
          reverted?: boolean;
          risk?: string | null;
          summary?: string | null;
          target?: string;
          tool?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_device_tokens: {
        Row: {
          created_at: string;
          expires_at: string | null;
          id: string;
          label: string;
          last_used_at: string | null;
          revoked: boolean;
          token_hash: string;
        };
        Insert: {
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          label?: string;
          last_used_at?: string | null;
          revoked?: boolean;
          token_hash: string;
        };
        Update: {
          created_at?: string;
          expires_at?: string | null;
          id?: string;
          label?: string;
          last_used_at?: string | null;
          revoked?: boolean;
          token_hash?: string;
        };
        Relationships: [];
      };
      admin_passkey_challenges: {
        Row: {
          challenge: string;
          created_at: string;
          expires_at: string;
          id: string;
          kind: string;
        };
        Insert: {
          challenge: string;
          created_at?: string;
          expires_at: string;
          id?: string;
          kind: string;
        };
        Update: {
          challenge?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          kind?: string;
        };
        Relationships: [];
      };
      admin_passkeys: {
        Row: {
          counter: number;
          created_at: string;
          credential_id: string;
          id: string;
          label: string | null;
          last_used_at: string | null;
          public_key: string;
          transports: string[];
        };
        Insert: {
          counter?: number;
          created_at?: string;
          credential_id: string;
          id?: string;
          label?: string | null;
          last_used_at?: string | null;
          public_key: string;
          transports?: string[];
        };
        Update: {
          counter?: number;
          created_at?: string;
          credential_id?: string;
          id?: string;
          label?: string | null;
          last_used_at?: string | null;
          public_key?: string;
          transports?: string[];
        };
        Relationships: [];
      };
      admin_recovery_codes: {
        Row: {
          code_hash: string;
          created_at: string;
          id: string;
          label: string | null;
          used_at: string | null;
        };
        Insert: {
          code_hash: string;
          created_at?: string;
          id?: string;
          label?: string | null;
          used_at?: string | null;
        };
        Update: {
          code_hash?: string;
          created_at?: string;
          id?: string;
          label?: string | null;
          used_at?: string | null;
        };
        Relationships: [];
      };
      admin_repository_settings: {
        Row: {
          default_branch: string;
          id: string;
          owner: string;
          repository: string;
          updated_at: string;
          work_branch_prefix: string;
        };
        Insert: {
          default_branch?: string;
          id?: string;
          owner: string;
          repository: string;
          updated_at?: string;
          work_branch_prefix?: string;
        };
        Update: {
          default_branch?: string;
          id?: string;
          owner?: string;
          repository?: string;
          updated_at?: string;
          work_branch_prefix?: string;
        };
        Relationships: [];
      };
      admin_secrets: {
        Row: {
          name: string;
          updated_at: string;
          value: string;
        };
        Insert: {
          name: string;
          updated_at?: string;
          value: string;
        };
        Update: {
          name?: string;
          updated_at?: string;
          value?: string;
        };
        Relationships: [];
      };
      ai_knowledge: {
        Row: {
          checksum: string;
          chunk_index: number;
          content: string;
          embedding: string;
          id: string;
          model_version: string;
          source: string;
          source_id: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          checksum: string;
          chunk_index?: number;
          content: string;
          embedding: string;
          id?: string;
          model_version?: string;
          source: string;
          source_id: string;
          title?: string;
          updated_at?: string;
        };
        Update: {
          checksum?: string;
          chunk_index?: number;
          content?: string;
          embedding?: string;
          id?: string;
          model_version?: string;
          source?: string;
          source_id?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_settings: {
        Row: {
          answer_style: string;
          blocked_topics: string;
          disabled_message: string;
          enabled: boolean;
          extra_rules: string;
          fallback_model: string;
          id: string;
          max_messages: number;
          model: string;
          provider: string;
          rate_limit_per_min: number;
          temperature: number;
          updated_at: string;
        };
        Insert: {
          answer_style?: string;
          blocked_topics?: string;
          disabled_message?: string;
          enabled?: boolean;
          extra_rules?: string;
          fallback_model?: string;
          id?: string;
          max_messages?: number;
          model?: string;
          provider?: string;
          rate_limit_per_min?: number;
          temperature?: number;
          updated_at?: string;
        };
        Update: {
          answer_style?: string;
          blocked_topics?: string;
          disabled_message?: string;
          enabled?: boolean;
          extra_rules?: string;
          fallback_model?: string;
          id?: string;
          max_messages?: number;
          model?: string;
          provider?: string;
          rate_limit_per_min?: number;
          temperature?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      api_rate_counters: {
        Row: {
          bucket: string;
          day: string;
          hits: number;
        };
        Insert: {
          bucket: string;
          day?: string;
          hits?: number;
        };
        Update: {
          bucket?: string;
          day?: string;
          hits?: number;
        };
        Relationships: [];
      };
      error_events: {
        Row: {
          context: Json | null;
          created_at: string;
          environment: string;
          fingerprint: string;
          id: string;
          kind: string;
          level: string;
          message: string;
          path: string | null;
          release: string | null;
          request_url: string | null;
          resolved: boolean;
          session_id: string | null;
          source: string;
          stack: string | null;
          status_code: number | null;
          user_agent: string | null;
        };
        Insert: {
          context?: Json | null;
          created_at?: string;
          environment?: string;
          fingerprint: string;
          id?: string;
          kind?: string;
          level?: string;
          message: string;
          path?: string | null;
          release?: string | null;
          request_url?: string | null;
          resolved?: boolean;
          session_id?: string | null;
          source?: string;
          stack?: string | null;
          status_code?: number | null;
          user_agent?: string | null;
        };
        Update: {
          context?: Json | null;
          created_at?: string;
          environment?: string;
          fingerprint?: string;
          id?: string;
          kind?: string;
          level?: string;
          message?: string;
          path?: string | null;
          release?: string | null;
          request_url?: string | null;
          resolved?: boolean;
          session_id?: string | null;
          source?: string;
          stack?: string | null;
          status_code?: number | null;
          user_agent?: string | null;
        };
        Relationships: [];
      };
      feature_flags: {
        Row: {
          description: string | null;
          enabled: boolean;
          key: string;
          label: string;
          page: string;
          updated_at: string;
        };
        Insert: {
          description?: string | null;
          enabled?: boolean;
          key: string;
          label: string;
          page: string;
          updated_at?: string;
        };
        Update: {
          description?: string | null;
          enabled?: boolean;
          key?: string;
          label?: string;
          page?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      interaction_overrides: {
        Row: {
          created_at: string;
          expert: string | null;
          id: string;
          level: string;
          mechanism: string | null;
          reason: string;
          slug_a: string;
          slug_b: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          expert?: string | null;
          id?: string;
          level: string;
          mechanism?: string | null;
          reason: string;
          slug_a: string;
          slug_b: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          expert?: string | null;
          id?: string;
          level?: string;
          mechanism?: string | null;
          reason?: string;
          slug_a?: string;
          slug_b?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      page_views: {
        Row: {
          country: string | null;
          created_at: string;
          device: string | null;
          internal_reason: string | null;
          is_bot: boolean;
          is_internal: boolean;
          id: string;
          path: string;
          referrer: string | null;
          session_id: string | null;
        };
        Insert: {
          country?: string | null;
          created_at?: string;
          device?: string | null;
          internal_reason?: string | null;
          is_bot?: boolean;
          is_internal?: boolean;
          id?: string;
          path: string;
          referrer?: string | null;
          session_id?: string | null;
        };
        Update: {
          country?: string | null;
          created_at?: string;
          device?: string | null;
          internal_reason?: string | null;
          is_bot?: boolean;
          is_internal?: boolean;
          id?: string;
          path?: string;
          referrer?: string | null;
          session_id?: string | null;
        };
        Relationships: [];
      };
      post_submissions: {
        Row: {
          admin_note: string | null;
          body: string;
          category: string | null;
          contact: string | null;
          created_at: string;
          id: string;
          pseudonym: string | null;
          status: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          admin_note?: string | null;
          body: string;
          category?: string | null;
          contact?: string | null;
          created_at?: string;
          id?: string;
          pseudonym?: string | null;
          status?: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          admin_note?: string | null;
          body?: string;
          category?: string | null;
          contact?: string | null;
          created_at?: string;
          id?: string;
          pseudonym?: string | null;
          status?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      posts: {
        Row: {
          author_id: string | null;
          category: string | null;
          content: string;
          created_at: string;
          excerpt: string | null;
          id: string;
          published: boolean;
          published_at: string | null;
          slug: string;
          title: string;
          updated_at: string;
        };
        Insert: {
          author_id?: string | null;
          category?: string | null;
          content?: string;
          created_at?: string;
          excerpt?: string | null;
          id?: string;
          published?: boolean;
          published_at?: string | null;
          slug: string;
          title: string;
          updated_at?: string;
        };
        Update: {
          author_id?: string | null;
          category?: string | null;
          content?: string;
          created_at?: string;
          excerpt?: string | null;
          id?: string;
          published?: boolean;
          published_at?: string | null;
          slug?: string;
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      site_content: {
        Row: {
          content: string;
          key: string;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          content?: string;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: {
          content?: string;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
        };
        Relationships: [];
      };
      site_theme: {
        Row: {
          category: string;
          draft_value: string | null;
          key: string;
          label: string | null;
          updated_at: string;
          value: string;
        };
        Insert: {
          category?: string;
          draft_value?: string | null;
          key: string;
          label?: string | null;
          updated_at?: string;
          value?: string;
        };
        Update: {
          category?: string;
          draft_value?: string | null;
          key?: string;
          label?: string | null;
          updated_at?: string;
          value?: string;
        };
        Relationships: [];
      };
      substance_overrides: {
        Row: {
          patch: Json;
          slug: string;
          updated_at: string;
        };
        Insert: {
          patch?: Json;
          slug: string;
          updated_at?: string;
        };
        Update: {
          patch?: Json;
          slug?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ui_texts: {
        Row: {
          category: string | null;
          description: string | null;
          key: string;
          updated_at: string;
          value: string;
        };
        Insert: {
          category?: string | null;
          description?: string | null;
          key: string;
          updated_at?: string;
          value?: string;
        };
        Update: {
          category?: string | null;
          description?: string | null;
          key?: string;
          updated_at?: string;
          value?: string;
        };
        Relationships: [];
      };
      usage_events: {
        Row: {
          created_at: string;
          detail: string | null;
          event_type: string;
          id: string;
          is_bot: boolean;
          is_internal: boolean;
          session_id: string | null;
        };
        Insert: {
          created_at?: string;
          detail?: string | null;
          event_type: string;
          id?: string;
          is_bot?: boolean;
          is_internal?: boolean;
          session_id?: string | null;
        };
        Update: {
          created_at?: string;
          detail?: string | null;
          event_type?: string;
          id?: string;
          is_bot?: boolean;
          is_internal?: boolean;
          session_id?: string | null;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_analytics: {
        Args: { p_from: string; p_to: string; p_include_internal?: boolean };
        Returns: Json;
      };
      api_rate_hit: { Args: { p_bucket: string }; Returns: number };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      match_ai_knowledge: {
        Args: { match_count?: number; query_embedding: string };
        Returns: {
          content: string;
          similarity: number;
          source: string;
          source_id: string;
          title: string;
        }[];
      };
    };
    Enums: {
      app_role: "admin" | "moderator" | "user";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const;
