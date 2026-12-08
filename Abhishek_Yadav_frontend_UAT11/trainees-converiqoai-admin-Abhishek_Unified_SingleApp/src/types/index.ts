export type { Contact, ContactFormData, ApiResponse, ValidationError, ApiError } from './contact';

// Survey Types
export interface CreateSurveyRequest {
  title: string;
  description?: string;
  questions?: Array<{
    text: string;
    type: string;
    options?: string[];
  }>;
}

export interface CreateSurveyResponse {
  survey_id: string;
  public_link: string;
  message?: string;
}

export interface SurveyListItem {
  survey_id: string;
  title?: string;
  survey_status?: 'active' | 'inactive' | string;
  sent_count?: number;
  created_at?: string;
  public_link?: string;
  message?: string;
}

export interface SendSurveyEmailRequest {
  survey_id: string;
  recipient_email: string;
  emails?: string[];
  subject?: string;
  message?: string;
}

export interface SendSurveyEmailResponse {
  message: string;
  recipient_email: string;
  survey_link: string;
  successful?: number; // Optional: number of successfully sent emails (for backward compatibility)
}

// Department Types
export interface Department {
  name: string;
  members: Array<{
    name: string;
    email: string;
  }>;
}