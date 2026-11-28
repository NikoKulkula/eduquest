import { useEffect, useMemo, useState } from 'react';
import ReactFlow, {
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  ConnectionMode,
  MiniMap
} from 'reactflow';
import 'reactflow/dist/style.css';
import { Info, BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import CourseNode from './CourseNode';
import TermNode from './TermNode';
import CourseFilters from './CourseFilters';
import { useAuthStore } from '../../store/authStore';
import { useTheme } from '../../hooks/useTheme';
import { useCourses } from '../../hooks/useCourses';
import { useCompletedCourses } from '../../hooks/useCompletedCourses';
import { useCoursesGraph, useCompletedCoursesGraph } from '../../hooks/useCoursesGraph';
import { useReviews } from '../../hooks/useReviews';
import { courseKey } from '../../services/reviewsApi';
import Modal from '../Modal';
import CourseReviews from '../Reviews/CourseReviews';

const nodeTypes = {
  course: CourseNode,
  term: TermNode,
};

const frame = 'h-[calc(100vh-15rem)] min-h-[28rem] w-full overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-soft dark:border-gray-800 dark:bg-gray-900';

const CurriculumVisualizer = () => {
  const { user } = useAuthStore();
  const { isDarkMode } = useTheme();
  const { courses, loading: coursesLoading, error: coursesError } = useCourses(user?.classId);
  const { completedCourses, loading: completedLoading } = useCompletedCourses();

  const [selectedPeriod, setSelectedPeriod] = useState<number | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);

  const planGraph = useCoursesGraph({
    courses,
    completedCourses,
    selectedPeriod,
    selectedDifficulty
  });
  const completedGraph = useCompletedCoursesGraph(completedCourses);

  // No course plan for the class yet: show the student's own completed courses instead
  const hasPlan = courses.length > 0;
  const { nodes: graphNodes, edges: initialEdges } = hasPlan ? planGraph : completedGraph;

  // Student ratings on the course cards; a click opens the course's reviews
  const { mine, summaries, updateMine } = useReviews();
  const [openCourse, setOpenCourse] = useState<{ name: string; href?: string; completed: boolean } | null>(null);
  const initialNodes = useMemo(
    () => graphNodes.map((n) => (n.type === 'course'
      ? { ...n, data: { ...n.data, review: summaries[courseKey(n.data.label)] } }
      : n)),
    [graphNodes, summaries],
  );

  // The first rows of every column: enough to fill the view at a readable zoom
  const topNodes = useMemo(
    () => initialNodes.filter((n) => n.position.y < 3 * 185).map((n) => ({ id: n.id })),
    [initialNodes],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  if (!user) {
    return (
      <div className={`${frame} flex items-center justify-center`}>
        <div className="text-red-500 dark:text-red-400">Please log in to view the curriculum.</div>
      </div>
    );
  }

  if (coursesLoading || completedLoading) {
    return (
      <div className={`${frame} flex items-center justify-center`}>
        <div className="text-gray-500 dark:text-gray-400">Loading courses...</div>
      </div>
    );
  }

  if (coursesError) {
    return (
      <div className={`${frame} flex items-center justify-center`}>
        <div className="text-red-500 dark:text-red-400">{coursesError}</div>
      </div>
    );
  }

  if (!hasPlan && completedCourses.length === 0) {
    return (
      <div className={`${frame} flex items-center justify-center p-6`}>
        <div className="max-w-md text-center">
          <BookOpen className="mx-auto h-10 w-10 text-gray-300 dark:text-gray-600" />
          <p className="mt-4 font-medium text-gray-900 dark:text-gray-100">No course data for class {user.classId} yet</p>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            {user.courseLink
              ? 'Your class’s course plan isn’t in EduQuest yet, and no completed courses were found in your Koski records.'
              : 'Your class’s course plan isn’t in EduQuest yet. Add your Opintopolku link to see your completed courses here.'}
          </p>
          {!user.courseLink && <Link to="/profile" className="btn btn-soft mt-4">Go to profile</Link>}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!hasPlan && (
        <div className="flex items-start gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            The course plan for class <strong>{user.classId}</strong> isn’t in EduQuest yet, so this map shows
            your <strong>{completedCourses.length} completed courses</strong> from Koski, grouped by semester.
          </p>
        </div>
      )}

      <div className={`${frame} relative`}>
        {hasPlan && (
          <CourseFilters
            courses={courses}
            selectedPeriod={selectedPeriod}
            selectedDifficulty={selectedDifficulty}
            onPeriodChange={setSelectedPeriod}
            onDifficultyChange={setSelectedDifficulty}
          />
        )}

        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={(_, node) => {
            if (node.type !== 'course') return;
            setOpenCourse({ name: node.data.label, href: node.data.href || undefined, completed: Boolean(node.data.isCompleted) });
          }}
          nodeTypes={nodeTypes}
          connectionMode={ConnectionMode.Strict}
          fitView
          // Fit the top of the map so cards stay readable; long columns continue below
          fitViewOptions={{ padding: 0.15, maxZoom: 1, nodes: topNodes }}
          minZoom={0.2}
          panOnScroll
          zoomOnScroll={false}
          className={isDarkMode ? 'react-flow-dark' : ''}
        >
          <Background color={isDarkMode ? '#3b4052' : '#cbcfdb'} gap={20} />
          <Controls className="dark:bg-gray-800 dark:text-gray-100" />
          {/* Only big maps need an overview; on small ones it would cover course cards */}
          {nodes.length > 16 && (
            <MiniMap
              nodeColor={n => n.type === 'term' ? '#7c5cfa' : n.data?.isCompleted ? '#10b981' : '#9aa0b4'}
              maskColor={isDarkMode ? 'rgba(13, 15, 25, 0.7)' : 'rgba(247, 247, 251, 0.7)'}
              className="hidden dark:bg-gray-800 md:block"
              style={{ width: 160, height: 110 }}
            />
          )}
        </ReactFlow>
      </div>

      <Modal isOpen={openCourse !== null} onClose={() => setOpenCourse(null)} title={openCourse?.name ?? 'Course'}>
        {openCourse && (
          <CourseReviews
            key={openCourse.name}
            courseName={openCourse.name}
            href={openCourse.href}
            canReview={openCourse.completed}
            myReview={mine[courseKey(openCourse.name)]}
            onMyReviewChange={(review) => updateMine(openCourse.name, review)}
          />
        )}
      </Modal>
    </div>
  );
};

export default CurriculumVisualizer;
