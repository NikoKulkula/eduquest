import { useState, useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';

export interface CompletedCourse {
  course_name: string;
  institution: string;
  credits: number;
  completion_date: string;
}

export const useCompletedCourses = () => {
  const { user } = useAuthStore();
  const [completedCourses, setCompletedCourses] = useState<CompletedCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCompletedCourses = async () => {
      if (!user?.id) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const response = await api.get(`/users/${user.id}/completed-courses`);
        setCompletedCourses(response.data);
      } catch (err) {
        console.error('Failed to fetch completed courses:', err);
        setError('Failed to fetch completed courses');
      } finally {
        setLoading(false);
      }
    };

    fetchCompletedCourses();
  }, [user?.id]);

  return { completedCourses, loading, error };
};