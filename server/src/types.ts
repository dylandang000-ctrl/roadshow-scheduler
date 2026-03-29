export interface Roadshow {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Slot {
  id: number;
  roadshow_id: number;
  date: string;
  start_time: string;
  duration_minutes: number;
  slot_order: number;
}

export interface Investor {
  id: number;
  roadshow_id: number;
  token: string;
  institution_name: string | null;
  email: string | null;
  num_attendees: number | null;
  signed_up: number;
  seen_by_admin: number;
  created_at: string;
  signed_up_at: string | null;
}

export interface Attendee {
  id: number;
  investor_id: number;
  name: string;
  email: string | null;
}

export interface Preference {
  id: number;
  investor_id: number;
  slot_id: number;
  rank: number;
}

export interface Assignment {
  id: number;
  investor_id: number;
  slot_id: number;
  assigned_at: string;
}
