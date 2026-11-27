import { useEffect, useState } from 'react';
import ReactFlow, { 
  Controls, 
  Background, 
  useNodesState, 
  useEdgesState, 
  ConnectionMode,
  MiniMap
} from 'reactflow';
import 'reactflow/dist/style.css';
import CourseNode from './CourseNode';
import CourseFilters from './CourseFilters';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../hooks/useTheme';
import { useCourses } from '../../hooks/useCourses';
import { useCompletedCourses } from '../../hooks/useCompletedCourses';
import { useCoursesGraph } from '../../hooks/useCoursesGraph';

const nodeTypes = {
  course: CourseNode,
};

const CurriculumVisualizer = () => {
  const { user } = useAuthStore();
  const { isDarkMode } = useTheme();
  const { courses, loading: coursesLoading, error: coursesError } = useCourses(user?.classId);
  const { completedCourses, loading: completedLoading } = useCompletedCourses();
  
  const [selectedPeriod, setSelectedPeriod] = useState<number | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);

  const { nodes: initialNodes, edges: initialEdges } = useCoursesGraph({
    courses,
    completedCourses,
    selectedPeriod,
    selectedDifficulty
  });

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  if (!user) {
    return (
      <div className="h-[calc(100vh-12rem)] w-full bg-gray-50 dark:bg-gray-900 rounded-lg shadow-inner flex items-center justify-center">
        <div className="text-red-500 dark:text-red-400">Please log in to view the curriculum.</div>
      </div>
    );
  }

  if (coursesLoading || completedLoading) {
    return (
      <div className="h-[calc(100vh-12rem)] w-full bg-gray-50 dark:bg-gray-900 rounded-lg shadow-inner flex items-center justify-center">
        <div className="text-gray-500 dark:text-gray-400">Loading courses...</div>
      </div>
    );
  }

  if (coursesError) {
    return (
      <div className="h-[calc(100vh-12rem)] w-full bg-gray-50 dark:bg-gray-900 rounded-lg shadow-inner flex items-center justify-center">
        <div className="text-red-500 dark:text-red-400">{coursesError}</div>
      </div>
    );
  }

  if (!courses.length) {
    return (
      <div className="h-[calc(100vh-12rem)] w-full bg-gray-50 dark:bg-gray-900 rounded-lg shadow-inner flex items-center justify-center">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <p>No course data for class {user.classId} yet.</p>
          <p className="text-sm mt-1">The curriculum appears here once the class's courses are added.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-12rem)] w-full bg-gray-50 dark:bg-gray-900 rounded-lg shadow-inner relative">
      <CourseFilters
        courses={courses}
        selectedPeriod={selectedPeriod}
        selectedDifficulty={selectedDifficulty}
        onPeriodChange={setSelectedPeriod}
        onDifficultyChange={setSelectedDifficulty}
      />
      
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        connectionMode={ConnectionMode.Strict}
        fitView
        className={isDarkMode ? 'react-flow-dark' : ''}
      >
        <Background color={isDarkMode ? '#374151' : '#e5e7eb'} />
        <Controls className="dark:bg-gray-800 dark:text-gray-100" />
        <MiniMap 
          nodeColor={n => n.data?.isCompleted ? '#22c55e' : '#6366f1'}
          maskColor={isDarkMode ? 'rgba(17, 24, 39, 0.7)' : 'rgba(249, 250, 251, 0.7)'}
          className="dark:bg-gray-800"
        />
      </ReactFlow>
    </div>
  );
};

export default CurriculumVisualizer;