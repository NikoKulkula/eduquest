import axios from 'axios';
import { RegisterData, User, AuthResponse, ProfileUpdateData } from '../types/auth';
import { Course } from '../types/course';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

console.log('API_URL:', API_URL);

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const auth = {
  async login(email: string, password: string): Promise<AuthResponse> {
    console.log('Attempting login for email:', email);
    try {
      const response = await api.post<AuthResponse>('/auth/login', { email, password });
      console.log('Login response:', response.data);
      return response.data;
    } catch (error) {
      console.error('Login error:', error);
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        throw new Error('Invalid email or password');
      }
      throw new Error('Login failed. Please try again.');
    }
  },
  
  async register(userData: RegisterData): Promise<User> {
    console.log('Registering user:', { ...userData, password: '[REDACTED]' });
    try {
      const response = await api.post<User>('/auth/register', userData);
      console.log('Registration response:', response.data);
      return response.data;
    } catch (error) {
      console.error('Registration error:', error);
      if (axios.isAxiosError(error) && error.response?.status === 400) {
        throw new Error(error.response.data.detail || 'Registration failed');
      }
      throw new Error('Registration failed. Please try again.');
    }
  },
  
  async updateProfile(userId: number, updates: ProfileUpdateData): Promise<User> {
    console.log('Updating profile for user:', userId, 'with data:', updates);
    try {
      const response = await api.put<{ id: number; name: string; email: string; courseLink: string | null }>(`/users/${userId}`, updates);
      console.log('Profile update response:', response.data);
      return {
        id: response.data.id,
        name: response.data.name,
        email: response.data.email,
        classId: '', // This will be preserved from the existing user state
        courseLink: response.data.courseLink || undefined
      };
    } catch (error) {
      console.error('Profile update error:', error);
      if (axios.isAxiosError(error)) {
        const errorMessage = error.response?.data?.detail || 'Profile update failed';
        throw new Error(errorMessage);
      }
      throw new Error('Failed to update profile. Please try again.');
    }
  },
};

export const courses = {
// src/services/api.ts - Update the getByClassId function
async getByClassId(classId: string): Promise<Course[]> {
  try {
    console.debug('Fetching courses for class:', classId);
    
    if (!classId) {
      console.error('Invalid classId provided:', classId);
      throw new Error('Invalid class ID');
    }

    const response = await api.get<Course[]>(`/${classId}`);
    
    console.debug('Raw API response:', response);
    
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
    
    console.debug('Transformed courses:', transformedCourses);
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
    console.log('Fetching class info for:', classId);
    try {
      const response = await api.get(`/${classId}/info`);
      console.log('Class info response:', response.data);
      return response.data;
    } catch (error) {
      console.error('Error fetching class info:', error);
      throw new Error('Failed to fetch class info');
    }
  },
};

export default api;