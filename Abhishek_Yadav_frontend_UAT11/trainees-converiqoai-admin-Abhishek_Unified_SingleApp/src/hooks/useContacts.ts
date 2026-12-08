import { useState, useEffect } from 'react';
import { contactService } from '@/services/contactService';
import { Contact } from '@/types/contact';

export interface UIContact {
  id: string;
  name: string;
  phone: string;
  email: string;
  company: string;
  status: 'Active' | 'DNC' | 'Unreachable';
  lastContacted: string;
  notes: string;
  tags: string[];
  assignedCampaign: string;
}

export function useContacts() {
  const [contacts, setContacts] = useState<UIContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchContacts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await contactService.getContacts();
      if (res && res.length > 0) {
        const mapped = res.map((c: Contact) => ({
          id: c._id || '',
          name: `${c.first_name || ''} ${c.last_name || ''}`.trim() || 'Unnamed Contact',
          phone: c.phones?.[0] || 'N/A',
          email: c.emails?.[0] || 'N/A',
          company: c.company || 'N/A',
          status: 'Active' as const,
          lastContacted: 'Never',
          notes: c.notes || '',
          tags: [c.type || 'Imported'],
          assignedCampaign: 'Product Offer May 2024'
        }));
        setContacts(mapped);
      } else {
        setContacts([]);
      }
    } catch (err) {
      console.error('Error fetching contacts from API:', err);
      setError(err instanceof Error ? err.message : 'Failed to load contacts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const addContact = async (contact: { name: string; phone: string; email: string; company: string }) => {
    try {
      const parts = contact.name.split(' ');
      const firstName = parts[0] || 'New';
      const lastName = parts.slice(1).join(' ') || 'Contact';

      const payload = {
        first_name: firstName,
        last_name: lastName,
        company: contact.company,
        job_title: 'Lead',
        emails: contact.email ? [contact.email] : [],
        phones: contact.phone ? [contact.phone] : [],
        address: '',
        significant_date: '',
        website: '',
        related_person: '',
        notes: 'Manually added via Outbound calling dashboard.'
      };

      const res = await contactService.createContact(payload);
      fetchContacts();
      return res;
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save contact.');
      throw err;
    }
  };

  const updateContact = async (updated: UIContact) => {
    try {
      const parts = updated.name.split(' ');
      const firstName = parts[0] || '';
      const lastName = parts.slice(1).join(' ') || '';

      const payload = {
        first_name: firstName,
        last_name: lastName,
        company: updated.company,
        job_title: 'Lead',
        emails: updated.email ? [updated.email] : [],
        phones: updated.phone ? [updated.phone] : [],
        address: '',
        significant_date: '',
        website: '',
        related_person: '',
        notes: updated.notes
      };

      await contactService.updateContact(updated.id, payload);
      fetchContacts();
    } catch (err) {
      console.error('Failed to update contact:', err);
    }
  };

  return {
    contacts,
    loading,
    error,
    addContact,
    updateContact,
    refresh: fetchContacts
  };
}
