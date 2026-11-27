import { useState, useEffect } from 'react';
import { Course } from '../types/course';
import { courses as coursesApi } from '../services/api';

export const useCourses = (classId?: string) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchCourses = async () => {
      if (!classId) return;
      
      try {
        setLoading(true);
        setError(null);
        const data = await coursesApi.getByClassId(classId);
        setCourses(data);
      } catch (err) {
        console.error('Error fetching courses:', err);
        setError('Failed to load courses. Please try again later.');
      } finally {
        setLoading(false);
      }
    };

    fetchCourses();
  }, [classId]);

  return { courses, loading, error };
};