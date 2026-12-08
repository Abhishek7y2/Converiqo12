export interface Organization {
  id: string;
  name: string;
  email: string;
  phone: string;
  industry: string;
  category: string;
  status: "Active" | "Renewal Completed" | "In Discussion" | "Legal Review" | "Converted";
  subStatus?: string;
  accountOwner: string;
  employeeCount: string | number;
  hqAddress?: string;
  country?: string;
  state?: string;
  city?: string;
  taxNumber?: string;
  gstin?: string;
  website?: string;
  linkedin?: string;
  instagram?: string;
  facebook?: string;
  fax?: string;
  contactsCount: number;
  onboardedOn: string;
  linkedContactIds?: string[];
  totalRevenue?: number;
}

