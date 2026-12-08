export interface Contact {
  _id?: string;
  first_name: string;
  last_name: string;
  type?: string;
  company?: string;
  job_title?: string;
  emails: string[];
  phones: string[];
  address?: string;
  significant_date?: string;
  website?: string;
  related_person?: string;
  notes?: string;
}

export interface ContactFormData {
  first_name: string;
  last_name: string;
  type?: string;
  company: string;
  job_title: string;
  emails: string[];
  phones: string[];
  address: string;
  significant_date: string;
  website: string;
  related_person: string;
  notes: string;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface ValidationError {
  loc: (string | number)[];
  msg: string;
  type: string;
}

export interface ApiError {
  detail: ValidationError[];
}

export type ContactStatus =
  | "Untouched"
  | "Closed Converted"
  | "Closed"
  | "Application Status"
  | "Application Sta..."
  | "Follow Up Needed"
  | "Interested"
  | "Date fixed"
  | "New";

export interface CrmContactRecord {
  id: string;
  name: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  businessEmail?: string;
  accountName: string;
  accountId?: string;
  role: string;
  status: ContactStatus;
  subStatus?: string;
  assignee: string;
  department: string;
  nextFollowUp?: string;
  createdOn: string;
  notes?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  dealsCount?: number;
  totalDealValue?: number;
}
