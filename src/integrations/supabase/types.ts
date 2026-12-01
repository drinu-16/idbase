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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admissions: {
        Row: {
          admitted_at: string | null
          bed: string | null
          created_at: string
          diagnosis: string | null
          discharge_type: string | null
          discharged_at: string | null
          id: string
          patient_id: string
          ward: string | null
        }
        ComputedFields: never
        Insert: {
          admitted_at?: string | null
          bed?: string | null
          created_at?: string
          diagnosis?: string | null
          discharge_type?: string | null
          discharged_at?: string | null
          id?: string
          patient_id: string
          ward?: string | null
        }
        Update: {
          admitted_at?: string | null
          bed?: string | null
          created_at?: string
          diagnosis?: string | null
          discharge_type?: string | null
          discharged_at?: string | null
          id?: string
          patient_id?: string
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admissions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_results: {
        Row: {
          collected_at: string
          created_at: string
          id: string
          patient_id: string
          result_value: number | null
          test_name: string
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          collected_at?: string
          created_at?: string
          id?: string
          patient_id: string
          result_value?: number | null
          test_name: string
          unit?: string | null
        }
        Update: {
          collected_at?: string
          created_at?: string
          id?: string
          patient_id?: string
          result_value?: number | null
          test_name?: string
          unit?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blood_results_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      blood_test_group_overrides: {
        Row: {
          created_at: string
          created_by: string | null
          group_name: string
          id: string
          test_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          group_name: string
          id?: string
          test_name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          group_name?: string
          id?: string
          test_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      blood_test_ranges: {
        Row: {
          created_at: string
          id: string
          range_high: number | null
          range_low: number | null
          test_name: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          range_high?: number | null
          range_low?: number | null
          test_name: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          range_high?: number | null
          range_low?: number | null
          test_name?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      consults: {
        Row: {
          age: number | null
          antibiotic_timeline: Json | null
          caring_team: string | null
          consult_date: string | null
          consult_time: string | null
          created_at: string
          diagnosis: string | null
          examination: string | null
          firm: string | null
          hpc: string | null
          id: string
          impression: string | null
          investigations: Json | null
          microbiology: Json | null
          parameters: string | null
          patient_id: string | null
          patient_id_number: string | null
          patient_name: string | null
          patient_surname: string | null
          plan: string | null
          pmh: string | null
          radiology: Json | null
          reason: string
          requested_by: string | null
          reviewer_name: string | null
          reviewer_reg: string | null
          reviewer_title: string | null
          sex: string | null
          specialty: string | null
          status: string
          tags: string[] | null
          team_id: string | null
          updated_at: string
          updates: Json | null
          ward: string | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          antibiotic_timeline?: Json | null
          caring_team?: string | null
          consult_date?: string | null
          consult_time?: string | null
          created_at?: string
          diagnosis?: string | null
          examination?: string | null
          firm?: string | null
          hpc?: string | null
          id?: string
          impression?: string | null
          investigations?: Json | null
          microbiology?: Json | null
          parameters?: string | null
          patient_id?: string | null
          patient_id_number?: string | null
          patient_name?: string | null
          patient_surname?: string | null
          plan?: string | null
          pmh?: string | null
          radiology?: Json | null
          reason?: string
          requested_by?: string | null
          reviewer_name?: string | null
          reviewer_reg?: string | null
          reviewer_title?: string | null
          sex?: string | null
          specialty?: string | null
          status?: string
          tags?: string[] | null
          team_id?: string | null
          updated_at?: string
          updates?: Json | null
          ward?: string | null
        }
        Update: {
          age?: number | null
          antibiotic_timeline?: Json | null
          caring_team?: string | null
          consult_date?: string | null
          consult_time?: string | null
          created_at?: string
          diagnosis?: string | null
          examination?: string | null
          firm?: string | null
          hpc?: string | null
          id?: string
          impression?: string | null
          investigations?: Json | null
          microbiology?: Json | null
          parameters?: string | null
          patient_id?: string | null
          patient_id_number?: string | null
          patient_name?: string | null
          patient_surname?: string | null
          plan?: string | null
          pmh?: string | null
          radiology?: Json | null
          reason?: string
          requested_by?: string | null
          reviewer_name?: string | null
          reviewer_reg?: string | null
          reviewer_title?: string | null
          sex?: string | null
          specialty?: string | null
          status?: string
          tags?: string[] | null
          team_id?: string | null
          updated_at?: string
          updates?: Json | null
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consults_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consults_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      discharge_letters: {
        Row: {
          admission_id: string | null
          content: string
          created_at: string
          created_by: string | null
          id: string
          patient_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admission_id?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          admission_id?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discharge_letters_admission_id_fkey"
            columns: ["admission_id"]
            isOneToOne: false
            referencedRelation: "admissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discharge_letters_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      microbiology_cultures: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          patient_id: string
          specimen_date: string
          specimen_time: string | null
          specimen_type: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          specimen_date?: string
          specimen_time?: string | null
          specimen_type?: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          specimen_date?: string
          specimen_time?: string | null
          specimen_type?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "microbiology_cultures_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      microbiology_organisms: {
        Row: {
          created_at: string
          culture_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          culture_id: string
          id?: string
          name?: string
        }
        Update: {
          created_at?: string
          culture_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "microbiology_organisms_culture_id_fkey"
            columns: ["culture_id"]
            isOneToOne: false
            referencedRelation: "microbiology_cultures"
            referencedColumns: ["id"]
          },
        ]
      }
      microbiology_sensitivities: {
        Row: {
          antibiotic: string
          created_at: string
          id: string
          organism_id: string | null
          result: string
        }
        ComputedFields: never
        Insert: {
          antibiotic: string
          created_at?: string
          id?: string
          organism_id?: string | null
          result?: string
        }
        Update: {
          antibiotic?: string
          created_at?: string
          id?: string
          organism_id?: string | null
          result?: string
        }
        Relationships: [
          {
            foreignKeyName: "microbiology_sensitivities_organism_id_fkey"
            columns: ["organism_id"]
            isOneToOne: false
            referencedRelation: "microbiology_organisms"
            referencedColumns: ["id"]
          },
        ]
      }
      outpatient_list_entries: {
        Row: {
          clinic_date: string | null
          comments: string | null
          created_at: string
          created_by: string | null
          id: string
          list_type: string
          mop_timeframe: string | null
          patient_id: string | null
          patient_id_number: string | null
          patient_name: string
          patient_surname: string | null
          reason: string | null
          team_id: string | null
        }
        ComputedFields: never
        Insert: {
          clinic_date?: string | null
          comments?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          list_type?: string
          mop_timeframe?: string | null
          patient_id?: string | null
          patient_id_number?: string | null
          patient_name: string
          patient_surname?: string | null
          reason?: string | null
          team_id?: string | null
        }
        Update: {
          clinic_date?: string | null
          comments?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          list_type?: string
          mop_timeframe?: string | null
          patient_id?: string | null
          patient_id_number?: string | null
          patient_name?: string
          patient_surname?: string | null
          reason?: string | null
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outpatient_list_entries_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "outpatient_list_entries_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      outpatient_visits: {
        Row: {
          created_at: string
          created_by: string | null
          dh: string | null
          id: string
          investigations: string | null
          observations: string | null
          patient_id_number: string | null
          patient_name: string
          patient_surname: string | null
          plan: string | null
          pmh: string | null
          reason_for_visit: string | null
          reviewer_name: string | null
          reviewer_reg: string | null
          team_id: string | null
          updated_at: string
          visit_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          dh?: string | null
          id?: string
          investigations?: string | null
          observations?: string | null
          patient_id_number?: string | null
          patient_name: string
          patient_surname?: string | null
          plan?: string | null
          pmh?: string | null
          reason_for_visit?: string | null
          reviewer_name?: string | null
          reviewer_reg?: string | null
          team_id?: string | null
          updated_at?: string
          visit_type?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          dh?: string | null
          id?: string
          investigations?: string | null
          observations?: string | null
          patient_id_number?: string | null
          patient_name?: string
          patient_surname?: string | null
          plan?: string | null
          pmh?: string | null
          reason_for_visit?: string | null
          reviewer_name?: string | null
          reviewer_reg?: string | null
          team_id?: string | null
          updated_at?: string
          visit_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "outpatient_visits_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      patient_notes: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          patient_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          patient_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "patient_notes_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          age: number | null
          bed: string
          created_at: string
          created_by: string | null
          date_of_admission: string | null
          date_of_birth: string | null
          diagnosis: string | null
          discharge_type: string | null
          discharged_at: string | null
          google_sheet_url: string | null
          id: string
          last_sync_at: string | null
          medical_record_number: string | null
          name: string
          surname: string | null
          team_id: string | null
          updated_at: string
          ward: string | null
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          bed?: string
          created_at?: string
          created_by?: string | null
          date_of_admission?: string | null
          date_of_birth?: string | null
          diagnosis?: string | null
          discharge_type?: string | null
          discharged_at?: string | null
          google_sheet_url?: string | null
          id?: string
          last_sync_at?: string | null
          medical_record_number?: string | null
          name: string
          surname?: string | null
          team_id?: string | null
          updated_at?: string
          ward?: string | null
        }
        Update: {
          age?: number | null
          bed?: string
          created_at?: string
          created_by?: string | null
          date_of_admission?: string | null
          date_of_birth?: string | null
          diagnosis?: string | null
          discharge_type?: string | null
          discharged_at?: string | null
          google_sheet_url?: string | null
          id?: string
          last_sync_at?: string | null
          medical_record_number?: string | null
          name?: string
          surname?: string | null
          team_id?: string | null
          updated_at?: string
          ward?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "patients_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          blood_result_id: string | null
          created_at: string
          file_name: string
          id: string
          note_id: string | null
          patient_id: string
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          blood_result_id?: string | null
          created_at?: string
          file_name?: string
          id?: string
          note_id?: string | null
          patient_id: string
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          blood_result_id?: string | null
          created_at?: string
          file_name?: string
          id?: string
          note_id?: string | null
          patient_id?: string
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "photos_blood_result_id_fkey"
            columns: ["blood_result_id"]
            isOneToOne: false
            referencedRelation: "blood_results"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "patient_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "photos_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      radiology_results: {
        Row: {
          addendum: string | null
          created_at: string
          created_by: string | null
          date_performed: string | null
          id: string
          image_path: string | null
          investigation_type: string
          patient_id: string
          reporting_doctor: string | null
          result: string
          status: string
          time_performed: string | null
        }
        ComputedFields: never
        Insert: {
          addendum?: string | null
          created_at?: string
          created_by?: string | null
          date_performed?: string | null
          id?: string
          image_path?: string | null
          investigation_type?: string
          patient_id: string
          reporting_doctor?: string | null
          result?: string
          status?: string
          time_performed?: string | null
        }
        Update: {
          addendum?: string | null
          created_at?: string
          created_by?: string | null
          date_performed?: string | null
          id?: string
          image_path?: string | null
          investigation_type?: string
          patient_id?: string
          reporting_doctor?: string | null
          result?: string
          status?: string
          time_performed?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "radiology_results_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_date: string | null
          id: string
          patient_id: string | null
          priority: string
          status: string
          tags: string[] | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          patient_id?: string | null
          priority?: string
          status?: string
          tags?: string[] | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          patient_id?: string | null
          priority?: string
          status?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          role: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          team_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          created_at: string
          created_by: string | null
          google_sheet_url: string | null
          id: string
          last_sync_at: string | null
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          google_sheet_url?: string | null
          id?: string
          last_sync_at?: string | null
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          google_sheet_url?: string | null
          id?: string
          last_sync_at?: string | null
          name?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
    }
    Enums: {
      app_role: "FY" | "BST" | "HST" | "RS" | "Consultant"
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
      app_role: ["FY", "BST", "HST", "RS", "Consultant"],
    },
  },
} as const
