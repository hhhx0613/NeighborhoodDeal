import client from './client';

export const fetchOrganizerGroups = () => client.get('/organizer/groups').then((res) => res.data);

export const createGroup = (data) => client.post('/organizer/groups', data).then((res) => res.data);

export const updateGroup = (id, data) => client.put(`/organizer/groups/${id}`, data).then((res) => res.data);

export const createGroupItem = (groupId, data) =>
  client.post(`/organizer/groups/${groupId}/items`, data).then((res) => res.data);

export const updateGroupItem = (id, data) => client.put(`/organizer/items/${id}`, data).then((res) => res.data);

export const removeGroupItem = (id) => client.delete(`/organizer/items/${id}`).then((res) => res.data);

export const fetchOrganizerOrders = () => client.get('/organizer/orders').then((res) => res.data);