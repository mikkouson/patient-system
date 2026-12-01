export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {

  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          patient_id: string | null
          performed_by: string | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          patient_id?: string | null
          performed_by?: string | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          patient_id?: string | null
          performed_by?: string | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_logs_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      care_notes: {
        Row: {
          attachment_path: string | null
          category: string
          content: string
          id: string
          patient_id: string
          recorded_at: string
          recorded_by: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          attachment_path?: string | null
          category?: string
          content: string
          id?: string
          patient_id: string
          recorded_at?: string
          recorded_by?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          attachment_path?: string | null
          category?: string
          content?: string
          id?: string
          patient_id?: string
          recorded_at?: string
          recorded_by?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "care_notes_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "care_notes_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_items: {
        Row: {
          created_at: string
          current_stock: number
          dosage_form: string | null
          expiration_date: string | null
          id: string
          medication_id: string | null
          medication_name: string
          minimum_stock: number
          patient_id: string
          storage_location: string | null
          strength: string | null
          unit: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_stock?: number
          dosage_form?: string | null
          expiration_date?: string | null
          id?: string
          medication_id?: string | null
          medication_name: string
          minimum_stock?: number
          patient_id: string
          storage_location?: string | null
          strength?: string | null
          unit: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_stock?: number
          dosage_form?: string | null
          expiration_date?: string | null
          id?: string
          medication_id?: string | null
          medication_name?: string
          minimum_stock?: number
          patient_id?: string
          storage_location?: string | null
          strength?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_medication_id_fkey"
            columns: ["medication_id"]
            isOneToOne: false
            referencedRelation: "medication_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_items_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medical_documents: {
        Row: {
          document_name: string
          document_type: Database["public"]["Enums"]["document_type"]
          file_size: number | null
          id: string
          mime_type: string | null
          notes: string | null
          patient_id: string
          storage_path: string
          uploaded_at: string
          uploaded_by: string | null
        }
        Insert: {
          document_name: string
          document_type?: Database["public"]["Enums"]["document_type"]
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          patient_id: string
          storage_path: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Update: {
          document_name?: string
          document_type?: Database["public"]["Enums"]["document_type"]
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          patient_id?: string
          storage_path?: string
          uploaded_at?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medical_documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_documents_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_administrations: {
        Row: {
          actual_dose: number | null
          administered_at: string | null
          administered_by: string | null
          dose_unit: string | null
          id: string
          medication_order_id: string
          notes: string | null
          patient_id: string
          reason: string | null
          recorded_at: string
          recorded_by: string | null
          schedule_id: string | null
          scheduled_for: string
          status: Database["public"]["Enums"]["administration_status"]
        }
        Insert: {
          actual_dose?: number | null
          administered_at?: string | null
          administered_by?: string | null
          dose_unit?: string | null
          id?: string
          medication_order_id: string
          notes?: string | null
          patient_id: string
          reason?: string | null
          recorded_at?: string
          recorded_by?: string | null
          schedule_id?: string | null
          scheduled_for: string
          status: Database["public"]["Enums"]["administration_status"]
        }
        Update: {
          actual_dose?: number | null
          administered_at?: string | null
          administered_by?: string | null
          dose_unit?: string | null
          id?: string
          medication_order_id?: string
          notes?: string | null
          patient_id?: string
          reason?: string | null
          recorded_at?: string
          recorded_by?: string | null
          schedule_id?: string | null
          scheduled_for?: string
          status?: Database["public"]["Enums"]["administration_status"]
        }
        Relationships: [
          {
            foreignKeyName: "medication_administrations_administered_by_fkey"
            columns: ["administered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_administrations_medication_order_id_patient_id_fkey"
            columns: ["medication_order_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "medication_orders"
            referencedColumns: ["id", "patient_id"]
          },
          {
            foreignKeyName: "medication_administrations_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_administrations_schedule_id_medication_order_id_fkey"
            columns: ["schedule_id", "medication_order_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "medication_schedules"
            referencedColumns: ["id", "medication_order_id", "patient_id"]
          },
        ]
      }
      medication_catalog: {
        Row: {
          brand_name: string | null
          created_at: string
          description: string | null
          dosage_form: string | null
          generic_name: string
          id: string
          route: string | null
          strength: string | null
        }
        Insert: {
          brand_name?: string | null
          created_at?: string
          description?: string | null
          dosage_form?: string | null
          generic_name: string
          id?: string
          route?: string | null
          strength?: string | null
        }
        Update: {
          brand_name?: string | null
          created_at?: string
          description?: string | null
          dosage_form?: string | null
          generic_name?: string
          id?: string
          route?: string | null
          strength?: string | null
        }
        Relationships: []
      }
      medication_orders: {
        Row: {
          created_at: string
          created_by: string | null
          daily_quantity: number | null
          dose_unit: string
          end_date: string | null
          expected_resume_at: string | null
          held_at: string | null
          held_by: string | null
          hold_reason: string | null
          id: string
          instructions: string | null
          is_prn: boolean
          medication_id: string | null
          medication_name: string
          patient_id: string
          prescribed_by: string | null
          prescribed_dose: number | null
          route: string | null
          special_instructions: string | null
          start_date: string
          status: Database["public"]["Enums"]["medication_status"]
          status_reason: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          daily_quantity?: number | null
          dose_unit: string
          end_date?: string | null
          expected_resume_at?: string | null
          held_at?: string | null
          held_by?: string | null
          hold_reason?: string | null
          id?: string
          instructions?: string | null
          is_prn?: boolean
          medication_id?: string | null
          medication_name: string
          patient_id: string
          prescribed_by?: string | null
          prescribed_dose?: number | null
          route?: string | null
          special_instructions?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["medication_status"]
          status_reason?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          daily_quantity?: number | null
          dose_unit?: string
          end_date?: string | null
          expected_resume_at?: string | null
          held_at?: string | null
          held_by?: string | null
          hold_reason?: string | null
          id?: string
          instructions?: string | null
          is_prn?: boolean
          medication_id?: string | null
          medication_name?: string
          patient_id?: string
          prescribed_by?: string | null
          prescribed_dose?: number | null
          route?: string | null
          special_instructions?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["medication_status"]
          status_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_orders_held_by_fkey"
            columns: ["held_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_orders_medication_id_fkey"
            columns: ["medication_id"]
            isOneToOne: false
            referencedRelation: "medication_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_orders_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_pharmacy_prices: {
        Row: {
          created_at: string
          currency: string
          id: string
          is_available: boolean
          is_discounted: boolean
          medication_order_id: string
          notes: string | null
          patient_id: string
          pharmacy_id: string
          price_checked_at: string
          recorded_by: string | null
          unit_price: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          is_available?: boolean
          is_discounted?: boolean
          medication_order_id: string
          notes?: string | null
          patient_id: string
          pharmacy_id: string
          price_checked_at?: string
          recorded_by?: string | null
          unit_price: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          is_available?: boolean
          is_discounted?: boolean
          medication_order_id?: string
          notes?: string | null
          patient_id?: string
          pharmacy_id?: string
          price_checked_at?: string
          recorded_by?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_pharmacy_prices_medication_order_id_patient_id_fkey"
            columns: ["medication_order_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "medication_orders"
            referencedColumns: ["id", "patient_id"]
          },
          {
            foreignKeyName: "medication_pharmacy_prices_pharmacy_id_patient_id_fkey"
            columns: ["pharmacy_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id", "patient_id"]
          },
          {
            foreignKeyName: "medication_pharmacy_prices_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      medication_schedules: {
        Row: {
          created_at: string
          days_of_week: number[]
          dose_amount: number
          dose_unit: string
          end_date: string | null
          id: string
          instructions: string | null
          is_active: boolean
          medication_order_id: string
          patient_id: string
          scheduled_time: string
          start_date: string
        }
        Insert: {
          created_at?: string
          days_of_week?: number[]
          dose_amount: number
          dose_unit: string
          end_date?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean
          medication_order_id: string
          patient_id: string
          scheduled_time: string
          start_date: string
        }
        Update: {
          created_at?: string
          days_of_week?: number[]
          dose_amount?: number
          dose_unit?: string
          end_date?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean
          medication_order_id?: string
          patient_id?: string
          scheduled_time?: string
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_schedules_medication_order_id_patient_id_fkey"
            columns: ["medication_order_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "medication_orders"
            referencedColumns: ["id", "patient_id"]
          },
        ]
      }
      medication_status_history: {
        Row: {
          authorized_by_name: string | null
          changed_at: string
          changed_by: string | null
          id: string
          medication_order_id: string
          new_status: Database["public"]["Enums"]["medication_status"]
          patient_id: string
          previous_status:
            | Database["public"]["Enums"]["medication_status"]
            | null
          reason: string | null
        }
        Insert: {
          authorized_by_name?: string | null
          changed_at?: string
          changed_by?: string | null
          id?: string
          medication_order_id: string
          new_status: Database["public"]["Enums"]["medication_status"]
          patient_id: string
          previous_status?:
            | Database["public"]["Enums"]["medication_status"]
            | null
          reason?: string | null
        }
        Update: {
          authorized_by_name?: string | null
          changed_at?: string
          changed_by?: string | null
          id?: string
          medication_order_id?: string
          new_status?: Database["public"]["Enums"]["medication_status"]
          patient_id?: string
          previous_status?:
            | Database["public"]["Enums"]["medication_status"]
            | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "medication_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medication_status_history_medication_order_id_patient_id_fkey"
            columns: ["medication_order_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "medication_orders"
            referencedColumns: ["id", "patient_id"]
          },
        ]
      }
      patient_memberships: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          joined_at: string | null
          patient_id: string
          role: Database["public"]["Enums"]["membership_role"]
          status: Database["public"]["Enums"]["membership_status"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          patient_id: string
          role?: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          joined_at?: string | null
          patient_id?: string
          role?: Database["public"]["Enums"]["membership_role"]
          status?: Database["public"]["Enums"]["membership_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_memberships_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_memberships_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          address: string | null
          allergies: string | null
          birth_date: string | null
          blood_type: string | null
          contact_number: string | null
          created_at: string
          created_by: string | null
          emergency_contact_name: string | null
          emergency_contact_number: string | null
          first_name: string
          id: string
          last_name: string
          medical_history: string | null
          middle_name: string | null
          sex: string | null
          timezone: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          allergies?: string | null
          birth_date?: string | null
          blood_type?: string | null
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          emergency_contact_name?: string | null
          emergency_contact_number?: string | null
          first_name: string
          id?: string
          last_name: string
          medical_history?: string | null
          middle_name?: string | null
          sex?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          allergies?: string | null
          birth_date?: string | null
          blood_type?: string | null
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          emergency_contact_name?: string | null
          emergency_contact_number?: string | null
          first_name?: string
          id?: string
          last_name?: string
          medical_history?: string | null
          middle_name?: string | null
          sex?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patients_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pharmacies: {
        Row: {
          branch: string | null
          contact_number: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          patient_id: string
          updated_at: string
        }
        Insert: {
          branch?: string | null
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          patient_id: string
          updated_at?: string
        }
        Update: {
          branch?: string | null
          contact_number?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          patient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pharmacies_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pharmacies_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name: string
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      stock_movements: {
        Row: {
          created_at: string
          id: string
          inventory_item_id: string
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          patient_id: string
          performed_by: string | null
          quantity: number
          reason: string | null
          reference_id: string | null
          stock_after: number
          stock_before: number
        }
        Insert: {
          created_at?: string
          id?: string
          inventory_item_id: string
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          patient_id: string
          performed_by?: string | null
          quantity: number
          reason?: string | null
          reference_id?: string | null
          stock_after: number
          stock_before: number
        }
        Update: {
          created_at?: string
          id?: string
          inventory_item_id?: string
          movement_type?: Database["public"]["Enums"]["stock_movement_type"]
          patient_id?: string
          performed_by?: string | null
          quantity?: number
          reason?: string | null
          reference_id?: string | null
          stock_after?: number
          stock_before?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_inventory_item_id_patient_id_fkey"
            columns: ["inventory_item_id", "patient_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id", "patient_id"]
          },
          {
            foreignKeyName: "stock_movements_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vital_signs: {
        Row: {
          created_at: string
          diastolic: number | null
          id: string
          measured_at: string
          notes: string | null
          numeric_value: number | null
          patient_id: string
          recorded_by: string | null
          systolic: number | null
          unit: string
          vital_type: Database["public"]["Enums"]["vital_type"]
        }
        Insert: {
          created_at?: string
          diastolic?: number | null
          id?: string
          measured_at?: string
          notes?: string | null
          numeric_value?: number | null
          patient_id: string
          recorded_by?: string | null
          systolic?: number | null
          unit: string
          vital_type: Database["public"]["Enums"]["vital_type"]
        }
        Update: {
          created_at?: string
          diastolic?: number | null
          id?: string
          measured_at?: string
          notes?: string | null
          numeric_value?: number | null
          patient_id?: string
          recorded_by?: string | null
          systolic?: number | null
          unit?: string
          vital_type?: Database["public"]["Enums"]["vital_type"]
        }
        Relationships: [
          {
            foreignKeyName: "vital_signs_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vital_signs_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      record_stock_movement: {
        Args: {
          p_direction?: string
          p_inventory_item_id: string
          p_movement_type: Database["public"]["Enums"]["stock_movement_type"]
          p_quantity: number
          p_reason?: string
          p_reference_id?: string
        }
        Returns: {
          created_at: string
          id: string
          inventory_item_id: string
          movement_type: Database["public"]["Enums"]["stock_movement_type"]
          patient_id: string
          performed_by: string | null
          quantity: number
          reason: string | null
          reference_id: string | null
          stock_after: number
          stock_before: number
        }
        SetofOptions: {
          from: "*"
          to: "stock_movements"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      administration_status:
        | "administered"
        | "missed"
        | "skipped"
        | "refused"
        | "held"
      document_type:
        | "prescription"
        | "medical_certificate"
        | "clinical_abstract"
        | "laboratory_result"
        | "medical_record"
        | "other"
      medication_status: "active" | "on_hold" | "completed" | "discontinued"
      membership_role: "owner" | "admin" | "caregiver" | "viewer"
      membership_status: "active" | "invited" | "inactive"
      stock_movement_type:
        | "purchase"
        | "restock"
        | "dispensed"
        | "adjustment"
        | "expired"
        | "damaged"
        | "returned"
      vital_type:
        | "blood_pressure"
        | "heart_rate"
        | "temperature"
        | "spo2"
        | "respiratory_rate"
        | "blood_glucose"
        | "weight"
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
    Enums: {
      administration_status: [
        "administered",
        "missed",
        "skipped",
        "refused",
        "held",
      ],
      document_type: [
        "prescription",
        "medical_certificate",
        "clinical_abstract",
        "laboratory_result",
        "medical_record",
        "other",
      ],
      medication_status: ["active", "on_hold", "completed", "discontinued"],
      membership_role: ["owner", "admin", "caregiver", "viewer"],
      membership_status: ["active", "invited", "inactive"],
      stock_movement_type: [
        "purchase",
        "restock",
        "dispensed",
        "adjustment",
        "expired",
        "damaged",
        "returned",
      ],
      vital_type: [
        "blood_pressure",
        "heart_rate",
        "temperature",
        "spo2",
        "respiratory_rate",
        "blood_glucose",
        "weight",
      ],
    },
  },
} as const
