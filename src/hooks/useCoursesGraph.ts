import { useMemo } from 'react';
import { Node, Edge } from 'reactflow';
import { Course } from '../types/course';
import { CompletedCourse } from './useCompletedCourses';

// Adjusted layout constants for better spacing
const VERTICAL_SPACING = 200;  // Increased vertical gap between nodes
const HORIZONTAL_SPACING = 400; // Increased horizontal gap between nodes
const NODES_PER_ROW = 3; // Reduced nodes per row for better readability

// Helper functions remain the same
const getDifficulty = (ects: string): 'Beginner' | 'Intermediate' | 'Advanced' => {
  const credits = parseInt(ects);
  if (credits >= 4) return 'Advanced';
  if (credits >= 2) return 'Intermediate';
  return 'Beginner';
};

const isCourseCompleted = (course: Course, completedCourses: CompletedCourse[]): boolean => {
  return completedCourses.some(completed => 
    completed.course_name.toLowerCase() === course.name.toLowerCase()
  );
};

interface UseCoursesGraphProps {
  courses: Course[];
  completedCourses: CompletedCourse[];
  selectedPeriod: number | null;
  selectedDifficulty: string | null;
}

export const useCoursesGraph = ({
  courses,
  completedCourses = [],
  selectedPeriod,
  selectedDifficulty,
}: UseCoursesGraphProps) => {
  return useMemo(() => {
    const nodes: Node[] = [];
    const edges: Edge[] = [];
    
    if (!courses || courses.length === 0) {
      return { nodes, edges };
    }

    // Filter and sort courses
    let filteredCourses = [...courses];
    
    if (selectedPeriod !== null) {
      filteredCourses = filteredCourses.filter(course => 
        course.periods.includes(selectedPeriod)
      );
    }

    if (selectedDifficulty !== null) {
      filteredCourses = filteredCourses.filter(course => 
        getDifficulty(course.ects) === selectedDifficulty
      );
    }

    // Group courses by their earliest period
    const coursesByPeriod = filteredCourses.reduce((acc, course) => {
      const earliestPeriod = Math.min(...course.periods);
      if (!acc[earliestPeriod]) {
        acc[earliestPeriod] = [];
      }
      acc[earliestPeriod].push(course);
      return acc;
    }, {} as Record<number, Course[]>);

    // Sort periods
    const sortedPeriods = Object.keys(coursesByPeriod)
      .map(Number)
      .sort((a, b) => a - b);

    // Create nodes with improved layout
    let nodeIndex = 0;
    sortedPeriods.forEach((period, periodIndex) => {
      const periodCourses = coursesByPeriod[period];
      
      // Sort courses within period by name
      periodCourses.sort((a, b) => a.name.localeCompare(b.name));
      
      periodCourses.forEach((course, courseIndex) => {
        const rowIndex = Math.floor(courseIndex / NODES_PER_ROW);
        const colIndex = courseIndex % NODES_PER_ROW;
        
        const node: Node = {
          id: course.course_id,
          type: 'course',
          position: {
            x: (periodIndex * HORIZONTAL_SPACING) + (colIndex * (HORIZONTAL_SPACING / 2)),
            y: rowIndex * VERTICAL_SPACING
          },
          data: {
            label: course.name,
            credits: parseInt(course.ects),
            duration: `Period ${course.periods?.join(', ') || 'N/A'}`,
            difficulty: getDifficulty(course.ects),
            href: course.href,
            isCompleted: isCourseCompleted(course, completedCourses)
          }
        };
        nodes.push(node);
        nodeIndex++;

        // Create edges to next period's courses
        if (periodIndex < sortedPeriods.length - 1) {
          const nextPeriod = sortedPeriods[periodIndex + 1];
          const nextPeriodCourses = coursesByPeriod[nextPeriod];
          
          nextPeriodCourses.forEach(nextCourse => {
            edges.push({
              id: `${course.course_id}-${nextCourse.course_id}`,
              source: course.course_id,
              target: nextCourse.course_id,
              type: 'smoothstep',
              animated: true,
              style: { stroke: '#94a3b8', strokeWidth: 2 }
            });
          });
        }
      });
    });

    return { nodes, edges };
  }, [courses, completedCourses, selectedPeriod, selectedDifficulty]);
};