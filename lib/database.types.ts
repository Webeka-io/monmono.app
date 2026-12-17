export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      conversations: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      entitlements: {
        Row: {
          billing_anchor: string | null
          cancel_at: string | null
          cancel_at_period_end: boolean
          current_period_end: string | null
          customer_id: string | null
          invoice_id: string | null
          offer_code: string | null
          paid_from: string | null
          paid_until: string | null
          pilot: boolean
          pilot_since: string | null
          status: string | null
          stripe_mode: string
          subscription_id: string | null
          sync_revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billing_anchor?: string | null
          cancel_at?: string | null
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          customer_id?: string | null
          invoice_id?: string | null
          offer_code?: string | null
          paid_from?: string | null
          paid_until?: string | null
          pilot?: boolean
          pilot_since?: string | null
          status?: string | null
          stripe_mode?: string
          subscription_id?: string | null
          sync_revision?: number
          user_id: string
        }
        Update: {
          billing_anchor?: string | null
          cancel_at?: string | null
          cancel_at_period_end?: boolean
          current_period_end?: string | null
          customer_id?: string | null
          invoice_id?: string | null
          offer_code?: string | null
          paid_from?: string | null
          paid_until?: string | null
          pilot?: boolean
          pilot_since?: string | null
          status?: string | null
          stripe_mode?: string
          subscription_id?: string | null
          sync_revision?: number
          user_id?: string
        }
        Relationships: []
      }
      exercise_attempts: {
        Row: {
          choice: number
          correct: boolean
          created_at: string
          exercise_id: string
          id: string
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          choice: number
          correct: boolean
          created_at?: string
          exercise_id: string
          id: string
          user_id: string
          version: number
        }
        Update: {
          choice?: number
          correct?: boolean
          created_at?: string
          exercise_id?: string
          id?: string
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          revision: number
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id: string
          revision?: number
          role: string
          status: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          revision?: number
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_user_id_conversation_id_fkey"
            columns: ["user_id", "conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      paco_days: {
        Row: {
          date: string
          facts: NonNullable<Json>
          user_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          date: string
          facts: NonNullable<Json>
          user_id: string
          version: number
        }
        Update: {
          date?: string
          facts?: NonNullable<Json>
          user_id?: string
          version?: number
        }
        Relationships: []
      }
      paco_pending: {
        Row: {
          attempts: number
          id: string
          role: string
          seq: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          id: string
          role?: string
          seq?: never
          user_id: string
        }
        Update: {
          attempts?: number
          id?: string
          role?: string
          seq?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paco_pending_user_id_id_role_fkey"
            columns: ["user_id", "id", "role"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["user_id", "id", "role"]
          },
        ]
      }
      paco_preferences: {
        Row: {
          epoch: number
          journal: boolean
          memory_since: string | null
          user_id: string
          written_only: boolean
        }
        ComputedFields: never
        Insert: {
          epoch?: number
          journal?: boolean
          memory_since?: string | null
          user_id: string
          written_only?: boolean
        }
        Update: {
          epoch?: number
          journal?: boolean
          memory_since?: string | null
          user_id?: string
          written_only?: boolean
        }
        Relationships: []
      }
      paco_reply_decisions: {
        Row: {
          listened_at: string | null
          offered: boolean
          operation: string
          outcome: string
          practice_day: string
          tier: string | null
          turn_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          listened_at?: string | null
          offered: boolean
          operation?: string
          outcome: string
          practice_day: string
          tier?: string | null
          turn_id: string
          user_id: string
        }
        Update: {
          listened_at?: string | null
          offered?: boolean
          operation?: string
          outcome?: string
          practice_day?: string
          tier?: string | null
          turn_id?: string
          user_id?: string
        }
        Relationships: []
      }
      practice_attempts: {
        Row: {
          assisted: boolean
          correct: boolean | null
          created_at: string
          details: NonNullable<Json>
          id: string
          item_id: string
          kind: string
          objective_id: string | null
          review: boolean
          session_id: string | null
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          assisted: boolean
          correct?: boolean | null
          created_at?: string
          details: NonNullable<Json>
          id: string
          item_id: string
          kind: string
          objective_id?: string | null
          review: boolean
          session_id?: string | null
          user_id: string
          version: string
        }
        Update: {
          assisted?: boolean
          correct?: boolean | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          item_id?: string
          kind?: string
          objective_id?: string | null
          review?: boolean
          session_id?: string | null
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_attempts_user_id_session_id_kind_fkey"
            columns: ["user_id", "session_id", "kind"]
            isOneToOne: false
            referencedRelation: "practice_sessions"
            referencedColumns: ["user_id", "id", "kind"]
          },
        ]
      }
      practice_oral_locks: {
        Row: {
          expires_at: string
          kind: string
          lease: string
          request_id: string
          revision: number
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string
          kind?: string
          lease?: string
          request_id: string
          revision: number
          session_id: string
          user_id: string
        }
        Update: {
          expires_at?: string
          kind?: string
          lease?: string
          request_id?: string
          revision?: number
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_oral_locks_user_id_session_id_kind_fkey"
            columns: ["user_id", "session_id", "kind"]
            isOneToOne: false
            referencedRelation: "practice_sessions"
            referencedColumns: ["user_id", "id", "kind"]
          },
        ]
      }
      practice_preferences: {
        Row: {
          days: number[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          days: number[]
          user_id: string
        }
        Update: {
          days?: number[]
          user_id?: string
        }
        Relationships: []
      }
      practice_quality: {
        Row: {
          id: string
          recommended: boolean
          review_of: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id: string
          recommended: boolean
          review_of?: string | null
          user_id: string
        }
        Update: {
          id?: string
          recommended?: boolean
          review_of?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_quality_user_id_id_fkey"
            columns: ["user_id", "id"]
            isOneToOne: true
            referencedRelation: "practice_attempts"
            referencedColumns: ["user_id", "id"]
          },
          {
            foreignKeyName: "practice_quality_user_id_review_of_fkey"
            columns: ["user_id", "review_of"]
            isOneToOne: false
            referencedRelation: "practice_quality"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      practice_reminders: {
        Row: {
          due: string
          error_id: string
          item_id: string
          kind: string
          last_day: string
          level: number
          objective_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          due: string
          error_id: string
          item_id: string
          kind: string
          last_day: string
          level: number
          objective_id?: string | null
          user_id: string
        }
        Update: {
          due?: string
          error_id?: string
          item_id?: string
          kind?: string
          last_day?: string
          level?: number
          objective_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_reminders_user_id_error_id_fkey"
            columns: ["user_id", "error_id"]
            isOneToOne: false
            referencedRelation: "practice_attempts"
            referencedColumns: ["user_id", "id"]
          },
        ]
      }
      practice_requests: {
        Row: {
          digest: string
          id: string
          revision: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          digest: string
          id: string
          revision?: number | null
          user_id: string
        }
        Update: {
          digest?: string
          id?: string
          revision?: number | null
          user_id?: string
        }
        Relationships: []
      }
      practice_sessions: {
        Row: {
          complete: boolean
          id: string
          kind: string
          revision: number
          state: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          complete: boolean
          id: string
          kind: string
          revision: number
          state: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          complete?: boolean
          id?: string
          kind?: string
          revision?: number
          state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      product_events: {
        Row: {
          created_at: string
          event: string
          ref: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          ref: string
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          ref?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          data: NonNullable<Json>
          revision: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          revision?: number
          user_id: string
        }
        Update: {
          data?: NonNullable<Json>
          revision?: number
          user_id?: string
        }
        Relationships: []
      }
      quotas: {
        Row: {
          created_at: string
          duration_ms: number
          feature: string
          id: string
          request_id: string | null
          success: boolean | null
          units: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number
          feature: string
          id?: string
          request_id?: string | null
          success?: boolean | null
          units?: number
          user_id: string
        }
        Update: {
          created_at?: string
          duration_ms?: number
          feature?: string
          id?: string
          request_id?: string | null
          success?: boolean | null
          units?: number
          user_id?: string
        }
        Relationships: []
      }
      stripe_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      finish_quota: {
        Args: {
          p_duration_ms?: number
          p_id: string
          p_success: boolean
          p_units?: number
        }
        Returns: undefined
      }
      finish_quota_v2: {
        Args: {
          p_duration_ms: number
          p_id: string
          p_success: boolean
          p_units: number
        }
        Returns: boolean
      }
      forget_practice: { Args: { p_user: string }; Returns: undefined }
      lock_practice_oral: {
        Args: {
          p_request: string
          p_revision: number
          p_session: string
          p_user: string
        }
        Returns: string
      }
      paco_cost_action: {
        Args: { p_action: string; p_input: Json; p_mode: string }
        Returns: Json
      }
      paco_gateway_action: {
        Args: { p_action: string; p_input: Json; p_mode: string }
        Returns: Json
      }
      paco_journal: {
        Args: { p_action: string; p_input: Json; p_user: string }
        Returns: boolean
      }
      paco_reply_action: {
        Args: { p_action: string; p_input: Json; p_user: string }
        Returns: Json
      }
      quota_v2: { Args: { p_input: Json; p_user: string }; Returns: Json }
      reserve_identified_quota: {
        Args: {
          p_feature: string
          p_limit: number
          p_rate: number
          p_request_id: string
          p_user_id: string
        }
        Returns: string
      }
      reserve_quota: {
        Args: {
          p_feature: string
          p_limit: number
          p_rate: number
          p_user_id: string
        }
        Returns: string
      }
      set_practice_days: {
        Args: { p_days: number[]; p_user: string }
        Returns: undefined
      }
      sync_billing: {
        Args: {
          p_customer: string
          p_end?: string
          p_id: string
          p_revision: number
          p_status?: string
          p_subscription?: string
          p_type: string
        }
        Returns: string
      }
      voice_ledger: {
        Args: { p_action: string; p_input: Json; p_user: string }
        Returns: Json
      }
      write_practice: {
        Args: { p_command: Json; p_measure: boolean; p_user: string }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
