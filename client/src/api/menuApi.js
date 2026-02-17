import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5001/api"
});

export const fetchTodaysMenu = async () => {
  const response = await API.get("/menu/today");
  return response.data;
};

export const fetchAllMenuItems = async () => {
  const response = await API.get("/menu");
  return response.data;
};

export const fetchActiveOrders = async () => {
  const response = await API.get("/orders/active");
  return response.data;
};

export const fetchOrderSummary = async () => {
  const response = await API.get("/orders/summary");
  return response.data;
};

export const updateTotalTables = async (totalTables) => {
  const response = await API.patch("/orders/tables", { totalTables });
  return response.data;
};

export const fetchIncomeDays = async () => {
  const response = await API.get("/orders/income/days");
  return response.data;
};

export const fetchIncomeByDate = async (dateKey) => {
  const response = await API.get(`/orders/income/day/${dateKey}`);
  return response.data;
};

export const fetchItemPerformance = async () => {
  const response = await API.get("/orders/performance/items");
  return response.data;
};

export const openOrder = async (tableNumber) => {
  const response = await API.post("/orders/open", { tableNumber });
  return response.data;
};

export const addOrderItem = async (orderId, menuItemId, quantity = 1) => {
  const response = await API.post(`/orders/${orderId}/items`, { menuItemId, quantity });
  return response.data;
};

export const createMenuItem = async (payload) => {
  const response = await API.post("/menu", payload);
  return response.data;
};

export const updateMenuItem = async (itemId, payload) => {
  const response = await API.put(`/menu/${itemId}`, payload);
  return response.data;
};

export const deleteMenuItem = async (itemId) => {
  const response = await API.delete(`/menu/${itemId}`);
  return response.data;
};

export const updateOrderItemStatus = async (orderId, itemId, status) => {
  const response = await API.patch(`/orders/${orderId}/items/${itemId}/status`, { status });
  return response.data;
};

export const cancelOrder = async (orderId) => {
  const response = await API.patch(`/orders/${orderId}/cancel`);
  return response.data;
};

export const completeOrder = async (orderId) => {
  const response = await API.patch(`/orders/${orderId}/complete`);
  return response.data;
};
