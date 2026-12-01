import { useMemo } from 'react';
import { Node, Edge } from 'reactflow';
import { Course } from '../types/course';
import { CompletedCourse } from './useCompletedCourses';
import { Translator, useT } from '../i18n';

// Both views: one column per period or semester, a header on top, course cards
// stacked under it. No lines between courses: there is no prerequisite data to draw.
const COLUMN_SPACING = 270; // cards are 220px wide
const ROW_SPACING = 185;
const HEADER_HEIGHT = 90;   // space under the column header

/** "Period 3", "Periods 14–23" or "Periods 1, 3": consecutive runs become ranges. */
const formatPeriods = (periods: number[], t: Translator['t']): string => {
  const sorted = [...new Set(periods ?? [])].filter((p) => p > 0).sort((a, b) => a - b);
  if (!sorted.length) return t('curriculum.noPeriod');
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j > i ? `${sorted[i]}–${sorted[j]}` : `${sorted[i]}`);
    i = j;
  }
  return t(sorted.length === 1 ? 'curriculum.periodOne' : 'curriculum.periodMany', { list: parts.join(', ') });
};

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
  const { t } = useT();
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
      .sort((a, b) => (a === 0 ? 1 : b === 0 ? -1 : a - b));   // unscheduled (0) last

    sortedPeriods.forEach((period, column) => {
      const periodCourses = [...coursesByPeriod[period]].sort((a, b) => a.name.localeCompare(b.name));
      const credits = periodCourses.reduce((sum, c) => sum + (parseFloat(c.ects) || 0), 0);

      nodes.push({
        id: `period-${period}`,
        type: 'term',
        position: { x: column * COLUMN_SPACING, y: 0 },
        data: { label: period === 0 ? t('curriculum.noPeriod') : t('curriculum.periodLabel', { n: period }), credits, count: periodCourses.length },
        draggable: false,
        selectable: false,
      });

      periodCourses.forEach((course, row) => {
        nodes.push({
          id: course.course_id,
          type: 'course',
          position: { x: column * COLUMN_SPACING, y: HEADER_HEIGHT + row * ROW_SPACING },
          data: {
            label: course.name,
            credits: parseInt(course.ects),
            duration: formatPeriods(course.periods, t),
            difficulty: getDifficulty(course.ects),
            href: course.href,
            isCompleted: isCourseCompleted(course, completedCourses),
            standalone: true, // no lines, so no connection handles
          },
        });
      });
    });

    return { nodes, edges };
  }, [courses, completedCourses, selectedPeriod, selectedDifficulty, t]);
};

// --- Fallback: a class without a course plan --------------------------------
// Draws the student's own completed courses (from Koski), one column per semester.


/** Finnish academic terms: autumn = Aug-Dec, spring = Jan-Jul. Sort key and label. */
const termOf = (isoDate: string, t: Translator['t']): { key: number; label: string } | null => {
  const [y, m] = isoDate.split('-').map(Number);
  if (!y || !m) return null;
  const autumn = m >= 8;
  return { key: y * 2 + (autumn ? 1 : 0), label: t(autumn ? 'curriculum.autumn' : 'curriculum.spring', { year: String(y) }) };
};

export const useCompletedCoursesGraph = (completedCourses: CompletedCourse[]) => {
  const { t, formatDate } = useT();
  return useMemo(() => {
    const nodes: Node[] = [];
    const terms = new Map<number, { label: string; courses: CompletedCourse[] }>();

    completedCourses.forEach((course) => {
      const term = termOf(course.completion_date, t) ?? { key: Number.MAX_SAFE_INTEGER, label: t('curriculum.noDate') };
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
          position: { x: column * COLUMN_SPACING, y: 0 },
          data: { label: term.label, credits, count: term.courses.length },
          draggable: false,
          selectable: false,
        });

        [...term.courses]
          .sort((a, b) => a.completion_date.localeCompare(b.completion_date) || a.course_name.localeCompare(b.course_name))
          .forEach((course, row) => {
            nodes.push({
              id: `done-${key}-${row}`,
              type: 'course',
              position: { x: column * COLUMN_SPACING, y: HEADER_HEIGHT + row * ROW_SPACING },
              data: {
                label: course.course_name,
                credits: course.credits,
                duration: course.completion_date ? t('curriculum.completedOn', { date: formatDate(course.completion_date) }) : t('curriculum.completed'),
                difficulty: getDifficulty(String(course.credits)),
                href: '',
                isCompleted: true,
                standalone: true,
              },
            });
          });
      });

    return { nodes, edges: [] as Edge[], termCount: terms.size };
  }, [completedCourses, t, formatDate]);
};
