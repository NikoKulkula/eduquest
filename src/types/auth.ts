export interface User {
  id: number;
  name: string;
  email: string;
  classId: string;
  courseLink?: string;
}

export interface AuthResponse {
  user: User;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  name: string;
  email: string;
  password: string;
  classId: string;
}

export interface ProfileUpdateData {
  name: string;
  email: string;
  courseLink?: string;
}