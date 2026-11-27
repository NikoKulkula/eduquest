import { Brain } from 'lucide-react';
import CurriculumVisualizer from '../components/CurriculumVisualizer';
import PageHeader from '../components/PageHeader';

const CurriculumPage = () => {
  return (
    <div className="page">
      <PageHeader
        icon={Brain}
        title="Curriculum map"
        description="Your studies on one map. Completed courses are green; click a course to see what other students say about it."
      />
      <CurriculumVisualizer />
    </div>
  );
};

export default CurriculumPage;
