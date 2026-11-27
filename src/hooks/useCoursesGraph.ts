import { useMemo } from 'react';
import { Node, Edge } from 'reactflow';
import { Course } from '../types/course';
import { CompletedCourse } from './useCompletedCourses';

// One column per period, courses stacked under each other (cards are 220px wide)
const PERIOD_SPACING = 300;
const VERTICAL_SPACING = 185;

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
    sortedPeriods.forEach((period, periodIndex) => {
      const periodCourses = coursesByPeriod[period];
      
      // Sort courses within period by name
      periodCourses.sort((a, b) => a.name.localeCompare(b.name));
      
      periodCourses.forEach((course, courseIndex) => {
        const node: Node = {
          id: course.course_id,
          type: 'course',
          position: {
            x: periodIndex * PERIOD_SPACING,
            y: courseIndex * VERTICAL_SPACING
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

// --- Fallback: a class without a course plan --------------------------------
// Draws the student's own completed courses (from Koski), one column per semester.

const TERM_SPACING = 270;  // column width
const ROW_SPACING = 185;   // gap between course cards
const HEADER_HEIGHT = 90;  // space under the semester header

/** Finnish academic terms: autumn = Aug-Dec, spring = Jan-Jul. Sort key and label. */
const termOf = (isoDate: string): { key: number; label: string } | null => {
  const [y, m] = isoDate.split('-').map(Number);
  if (!y || !m) return null;
  const autumn = m >= 8;
  return { key: y * 2 + (autumn ? 1 : 0), label: `${autumn ? 'Autumn' : 'Spring'} ${y}` };
};

export const useCompletedCoursesGraph = (completedCourses: CompletedCourse[]) => {
  return useMemo(() => {
    const nodes: Node[] = [];
    const terms = new Map<number, { label: string; courses: CompletedCourse[] }>();

    completedCourses.forEach((course) => {
      const term = termOf(course.completion_date) ?? { key: Number.MAX_SAFE_INTEGER, label: 'No date' };
      if (!terms.has(term.key)) terms.set(term.key, { label: term.label, courses: [] });
      terms.get(term.key)!.courses.push(course);
    });

    [...terms.entries()]
      .sort(([a], [b]) => a - b)
      .forEach(([key, term], column) => {
        const credits = term.courses.reduce((sum, c) => sum + c.credits, 0);
        nodes.push({
          id: `term-${key}`,
          type: 'term',
          position: { x: column * TERM_SPACING, y: 0 },
          data: { label: term.label, credits, count: term.courses.length },
          draggable: false,
          selectable: false,
        });

        [...term.courses]
          .sort((a, b) => a.completion_date.localeCompare(b.completion_date) || a.course_name.localeCompare(b.course_name))
          .forEach((course, row) => {
            const [y, m, d] = course.completion_date.split('-');
            nodes.push({
              id: `done-${key}-${row}`,
              type: 'course',
              position: { x: column * TERM_SPACING, y: HEADER_HEIGHT + row * ROW_SPACING },
              data: {
                label: course.course_name,
                credits: course.credits,
                duration: d ? `Completed ${d}/${m}/${y}` : 'Completed',
                difficulty: getDifficulty(String(course.credits)),
                href: '',
                isCompleted: true,
                standalone: true, // no prerequisite links, so no connection handles
              },
            });
          });
      });

    return { nodes, edges: [] as Edge[], termCount: terms.size };
  }, [completedCourses]);
};
