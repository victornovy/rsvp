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
      access_links: {
        Row: {
          created_at: string
          event_id: string
          expires_at: string | null
          id: string
          kind: string
          label: string | null
          revoked: boolean
          token: string
        }
        Insert: {
          created_at?: string
          event_id: string
          expires_at?: string | null
          id?: string
          kind?: string
          label?: string | null
          revoked?: boolean
          token: string
        }
        Update: {
          created_at?: string
          event_id?: string
          expires_at?: string | null
          id?: string
          kind?: string
          label?: string | null
          revoked?: boolean
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "access_links_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      credentials: {
        Row: {
          checked_in_at: string | null
          checked_in_by: string | null
          checkin_method: string
          created_at: string
          event_id: string
          guest_id: string
          id: string
          qr_token: string
          status: string
        }
        Insert: {
          checked_in_at?: string | null
          checked_in_by?: string | null
          checkin_method?: string
          created_at?: string
          event_id: string
          guest_id: string
          id?: string
          qr_token: string
          status?: string
        }
        Update: {
          checked_in_at?: string | null
          checked_in_by?: string | null
          checkin_method?: string
          created_at?: string
          event_id?: string
          guest_id?: string
          id?: string
          qr_token?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "credentials_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credentials_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      event_addons: {
        Row: {
          addon: string
          created_at: string
          event_id: string
          id: string
          payment_id: string | null
          people_limit: number | null
          status: string
        }
        Insert: {
          addon: string
          created_at?: string
          event_id: string
          id?: string
          payment_id?: string | null
          people_limit?: number | null
          status?: string
        }
        Update: {
          addon?: string
          created_at?: string
          event_id?: string
          id?: string
          payment_id?: string | null
          people_limit?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_addons_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: true
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_addons_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          allow_manual_checkin: boolean
          anti_penetra: boolean
          ask_age: boolean
          ask_dietary: boolean
          calc_origem: string | null
          calc_snapshot: Json | null
          child_age_limit: number | null
          created_at: string
          default_companions: number
          description: string | null
          event_date: string
          id: string
          image_url: string | null
          invite_mode: string
          is_paid: boolean
          location: string | null
          max_people: number
          owner_id: string
          public_token: string
          status: string
          theme: string
          title: string
          updated_at: string
          whatsapp_message_template: string | null
        }
        Insert: {
          allow_manual_checkin?: boolean
          anti_penetra?: boolean
          ask_age?: boolean
          ask_dietary?: boolean
          calc_origem?: string | null
          calc_snapshot?: Json | null
          child_age_limit?: number | null
          created_at?: string
          default_companions?: number
          description?: string | null
          event_date: string
          id?: string
          image_url?: string | null
          invite_mode?: string
          is_paid?: boolean
          location?: string | null
          max_people?: number
          owner_id: string
          public_token: string
          status?: string
          theme?: string
          title: string
          updated_at?: string
          whatsapp_message_template?: string | null
        }
        Update: {
          allow_manual_checkin?: boolean
          anti_penetra?: boolean
          ask_age?: boolean
          ask_dietary?: boolean
          calc_origem?: string | null
          calc_snapshot?: Json | null
          child_age_limit?: number | null
          created_at?: string
          default_companions?: number
          description?: string | null
          event_date?: string
          id?: string
          image_url?: string | null
          invite_mode?: string
          is_paid?: boolean
          location?: string | null
          max_people?: number
          owner_id?: string
          public_token?: string
          status?: string
          theme?: string
          title?: string
          updated_at?: string
          whatsapp_message_template?: string | null
        }
        Relationships: []
      }
      funnel_events: {
        Row: {
          addon: string
          created_at: string
          event_id: string | null
          id: string
          owner_id: string
          placement: string
          step: string
        }
        Insert: {
          addon: string
          created_at?: string
          event_id?: string | null
          id?: string
          owner_id?: string
          placement: string
          step: string
        }
        Update: {
          addon?: string
          created_at?: string
          event_id?: string | null
          id?: string
          owner_id?: string
          placement?: string
          step?: string
        }
        Relationships: [
          {
            foreignKeyName: "funnel_events_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          age: number | null
          cancelled_at: string | null
          companions_allowed: number | null
          contact: string | null
          created_at: string
          dietary_restrictions: string | null
          event_id: string
          guest_token: string
          id: string
          main_guest_id: string | null
          name: string
          responded_by: string | null
          response: string
          updated_at: string
        }
        Insert: {
          age?: number | null
          cancelled_at?: string | null
          companions_allowed?: number | null
          contact?: string | null
          created_at?: string
          dietary_restrictions?: string | null
          event_id: string
          guest_token: string
          id?: string
          main_guest_id?: string | null
          name: string
          responded_by?: string | null
          response?: string
          updated_at?: string
        }
        Update: {
          age?: number | null
          cancelled_at?: string | null
          companions_allowed?: number | null
          contact?: string | null
          created_at?: string
          dietary_restrictions?: string | null
          event_id?: string
          guest_token?: string
          id?: string
          main_guest_id?: string | null
          name?: string
          responded_by?: string | null
          response?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_main_guest_id_fkey"
            columns: ["main_guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          addon: string
          amount_cents: number
          checkout_id: string | null
          created_at: string
          event_id: string
          id: string
          people_limit: number | null
          provider: string
          provider_payment_id: string | null
          status: string
        }
        Insert: {
          addon: string
          amount_cents: number
          checkout_id?: string | null
          created_at?: string
          event_id: string
          id?: string
          people_limit?: number | null
          provider?: string
          provider_payment_id?: string | null
          status?: string
        }
        Update: {
          addon?: string
          amount_cents?: number
          checkout_id?: string | null
          created_at?: string
          event_id?: string
          id?: string
          people_limit?: number | null
          provider?: string
          provider_payment_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_checkout_id_fkey"
            columns: ["checkout_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      checkin_credential: {
        Args: { p_link_token: string; p_qr_token: string }
        Returns: Json
      }
      checkin_manual: {
        Args: { p_guest_id: string; p_link_token: string }
        Returns: Json
      }
      checkin_search: {
        Args: { p_link_token: string; p_query: string }
        Returns: Json
      }
      respond_invite: {
        Args: {
          p_age?: number
          p_companion_ages?: number[]
          p_companions?: string[]
          p_dietary?: string
          p_guest_id: string
          p_response: string
        }
        Returns: undefined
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
    Enums: {},
  },
} as const
