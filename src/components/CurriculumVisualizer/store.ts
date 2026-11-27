import { create } from 'zustand';
import { Node, Edge } from 'reactflow';

interface CourseStore {
  nodes: Node[];
  edges: Edge[];
}

const initialNodes: Node[] = [
  {
    id: '1',
    type: 'course',
    position: { x: 250, y: 0 },
    data: {
      label: 'Programming Basics',
      credits: 5,
      duration: '8 weeks',
      difficulty: 'Beginner',
    },
  },
  {
    id: '2',
    type: 'course',
    position: { x: 0, y: 150 },
    data: {
      label: 'Web Development',
      credits: 5,
      duration: '8 weeks',
      difficulty: 'Intermediate',
    },
  },
  {
    id: '3',
    type: 'course',
    position: { x: 250, y: 150 },
    data: {
      label: 'Data Structures',
      credits: 6,
      duration: '10 weeks',
      difficulty: 'Intermediate',
    },
  },
  {
    id: '4',
    type: 'course',
    position: { x: 500, y: 150 },
    data: {
      label: 'Database Systems',
      credits: 5,
      duration: '8 weeks',
      difficulty: 'Intermediate',
    },
  },
  {
    id: '5',
    type: 'course',
    position: { x: 250, y: 300 },
    data: {
      label: 'Advanced Algorithms',
      credits: 7,
      duration: '12 weeks',
      difficulty: 'Advanced',
    },
  },
];

const initialEdges: Edge[] = [
  { id: 'e1-2', source: '1', target: '2' },
  { id: 'e1-3', source: '1', target: '3' },
  { id: 'e1-4', source: '1', target: '4' },
  { id: 'e3-5', source: '3', target: '5' },
];

export const useStore = create<CourseStore>(() => ({
  nodes: initialNodes,
  edges: initialEdges,
}));