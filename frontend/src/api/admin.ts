import {
  ApiError,
  apiAdminDelete,
  apiAdminGet,
  apiAdminPatch,
  apiAdminPost,
  apiPost,
} from "./client";
import { readAdminToken } from "../admin/storage";
import type {
  AdminOrder,
  AdminProduct,
  AdminReview,
  OrderListItem,
  OrderStatus,
  Overview,
  ProductWrite,
  ReviewFilter,
} from "./types";

export type AdminUser = {
  id: string;
  email: string;
};

export type AdminLoginResponse = {
  access_token: string;
  token_type: string;
  admin: AdminUser;
};

function adminToken() {
  const token = readAdminToken();
  if (!token) {
    throw new ApiError("Not authenticated", 401);
  }
  return token;
}

export function loginAdmin(email: string, password: string) {
  return apiPost<AdminLoginResponse>("/api/admin/login", { email, password });
}

export function getAdminMe() {
  return apiAdminGet<AdminUser>("/api/admin/me", adminToken());
}

export function logoutAdmin() {
  const token = readAdminToken();
  if (!token) {
    return Promise.resolve({ detail: "Logged out" });
  }
  return apiAdminPost<{ detail: string }>("/api/admin/logout", token);
}

export function getAdminOverview() {
  return apiAdminGet<Overview>("/api/admin/overview", adminToken());
}

export function getAdminOrders(status?: OrderStatus) {
  const query = status ? `?status=${status}` : "";
  return apiAdminGet<OrderListItem[]>(`/api/admin/orders${query}`, adminToken());
}

export function getAdminOrder(id: string) {
  return apiAdminGet<AdminOrder>(`/api/admin/orders/${id}`, adminToken());
}

export function updateAdminOrderStatus(id: string, status: OrderStatus) {
  return apiAdminPatch<AdminOrder>(`/api/admin/orders/${id}`, adminToken(), { status });
}

export function getAdminProducts() {
  return apiAdminGet<AdminProduct[]>("/api/admin/products", adminToken());
}

export function getAdminProduct(id: string) {
  return apiAdminGet<AdminProduct>(`/api/admin/products/${id}`, adminToken());
}

export function createAdminProduct(payload: ProductWrite) {
  return apiAdminPost<AdminProduct>("/api/admin/products", adminToken(), payload);
}

export function updateAdminProduct(id: string, payload: ProductWrite) {
  return apiAdminPatch<AdminProduct>(`/api/admin/products/${id}`, adminToken(), payload);
}

export function deleteAdminProduct(id: string) {
  return apiAdminDelete(`/api/admin/products/${id}`, adminToken());
}

export function getAdminReviews(filter: ReviewFilter = "all") {
  return apiAdminGet<AdminReview[]>(`/api/admin/reviews?filter=${filter}`, adminToken());
}

export function updateAdminReviewApproval(id: string, isApproved: boolean) {
  return apiAdminPatch<AdminReview>(`/api/admin/reviews/${id}`, adminToken(), {
    is_approved: isApproved,
  });
}

export function deleteAdminReview(id: string) {
  return apiAdminDelete(`/api/admin/reviews/${id}`, adminToken());
}
