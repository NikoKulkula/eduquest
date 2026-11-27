export interface Course {
  course_id: string;
  class_id: string;
  name: string;
  periods: number[];
  ects: string;
  href: string;
}

export interface CourseNode {
  id: string;
  type: 'course';
  position: { x: number; y: number };
  data: {
    label: string;
    credits: number;
    duration: string;
    difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
    href: string;
  };
}