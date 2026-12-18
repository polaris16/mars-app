import type { Contact, ContactRequestItem } from '@/services/contacts';
import type { ApiContact, ContactRequest } from '@/services/contacts-api';

export function mapApiContact(item: ApiContact): Contact {
  return {
    id: String(item.relationship_id),
    name: item.contact_user.display_name || `用户 ${item.contact_user.user_id}`,
    note: '',
    tag: item.relationship_label || '好友',
  };
}

export function mapContactRequest(request: ContactRequest): ContactRequestItem {
  const contactUser = request.contact_user;
  return {
    id: String(request.request_id),
    requestId: request.request_id,
    name: contactUser.display_name || `用户 ${contactUser.user_id}`,
    note: request.message || '',
  };
}
