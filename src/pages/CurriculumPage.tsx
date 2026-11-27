import CurriculumVisualizer from '../components/CurriculumVisualizer';

const CurriculumPage = () => {
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8 text-gray-800 dark:text-gray-100">
        Course Prerequisites Visualization
      </h1>
      <CurriculumVisualizer />
    </div>
  );
};

export default CurriculumPage;