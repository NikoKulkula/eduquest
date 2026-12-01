import axios from 'axios';
import { RegisterData, User, AuthResponse, ProfileUpdateData } from '../types/auth';
import { Course } from '../types/course';
import { useAuthStore } from '../store/authStore';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';


const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach the login token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Expired or invalid token: log out so the user is sent back to the login page.
// Login itself also answers 401 (wrong password), that must not log anyone out.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLoginRequest = error.config?.url?.startsWith('/auth/');
    if (axios.isAxiosError(error) && error.response?.status === 401 && !isLoginRequest) {
      useAuthStore.getState().logout();
    }
    return Promise.reject(error);
  }
);

export const auth = {
  async login(email: string, password: string): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/login', { email, password });
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        throw new Error('Invalid email or password');
      }
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        throw new Error('Too many login attempts. Please wait a minute and try again.');
      }
      throw new Error('Login failed. Please try again.');
    }
  },
  
  async register(userData: RegisterData): Promise<AuthResponse> {
    try {
      const response = await api.post<AuthResponse>('/auth/register', userData);
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && [400, 409].includes(error.response?.status ?? 0)) {
        throw new Error(error.response?.data.detail || 'Registration failed, please try again');
      }
      if (axios.isAxiosError(error) && error.response?.status === 422) {
        // FastAPI validation error: show the first field's message
        const first = error.response.data?.detail?.[0];
        const field = first?.loc?.[first.loc.length - 1];
        const message = String(first?.msg ?? '').replace(/^Value error, /, '');
        // Our own validators have whole-sentence messages; pydantic's built-in ones need the field name
        if (message === 'Class ID must be 2-20 letters, digits or dashes, e.g. TTV22SAI') throw new Error(message);
        throw new Error(field ? `${field}: ${message}` : 'Check the form and try again.');
      }
      if (axios.isAxiosError(error) && error.response?.status === 429) {
        throw new Error('Too many attempts. Please wait a minute and try again.');
      }
      throw new Error('Registration failed, please try again');
    }
  },
  
  async updateProfile(userId: number, updates: ProfileUpdateData): Promise<User> {
    try {
      const response = await api.put<{ id: number; name: string; email: string; course_link: string | null }>(`/users/${userId}`, updates);
      return {
        id: response.data.id,
        name: response.data.name,
        email: response.data.email,
        classId: '', // This will be preserved from the existing user state
        courseLink: response.data.course_link || undefined
      };
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.detail || 'Could not update the profile, please try again';
        throw new Error(errorMessage);
      }
      throw new Error('Could not update the profile, please try again');
    }
  },
};

export interface ClassOption {
  class_id: string;
  start_date: string;
}

export const classes = {
  // Public endpoint: needed on the sign-up form before the user has a token
  async getAll(): Promise<ClassOption[]> {
    const response = await api.get<ClassOption[]>('/classes');
    return response.data;
  },
};

export const courses = {
async getByClassId(classId: string): Promise<Course[]> {
  try {
    
    if (!classId) {
      console.error('Invalid classId provided:', classId);
      throw new Error('Invalid class ID');
    }

    const response = await api.get<Course[]>(`/${classId}`);
    
    
    if (!response.data) {
      console.error('Empty response received');
      throw new Error('No data received from server');
    }

    if (!Array.isArray(response.data)) {
      console.error('Invalid response format:', response.data);
      throw new Error('Invalid response format from server');
    }

    // Transform and validate each course
    const transformedCourses: Course[] = response.data.map((course, index) => {
      if (!course.course_id || !course.name) {
        console.error(`Invalid course data at index ${index}:`, course);
        throw new Error('Invalid course data received');
      }

      return {
        course_id: course.course_id,
        class_id: course.class_id,
        name: course.name,
        periods: Array.isArray(course.periods) ? course.periods : [],
        ects: course.ects?.toString() || "0",
        href: course.href || ""
      };
    });
    
    return transformedCourses;
  } catch (error) {
    console.error('Error fetching courses:', error);
    if (axios.isAxiosError(error)) {
      const message = error.response?.data?.detail || error.message;
      throw new Error(`Failed to fetch courses: ${message}`);
    }
    throw error;
  }
},

  
  async getClassInfo(classId: string) {
    try {
      const response = await api.get(`/${classId}/info`);
      return response.data;
    } catch (error) {
      console.error('Error fetching class info:', error);
      throw new Error('Failed to fetch class info');
    }
  },
};

export default api;