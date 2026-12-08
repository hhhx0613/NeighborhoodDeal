import client from './client';

export const fetchOrders = (params) => client.get('/orders', { params }).then((res) => res.data);

export const fetchOrder = (id) => client.get(`/orders/${id}`).then((res) => res.data);

export const createOrder = (data) => client.post('/orders', data).then((res) => res.data);

export const payOrder = (id) => client.post(`/orders/${id}/pay`).then((res) => res.data);