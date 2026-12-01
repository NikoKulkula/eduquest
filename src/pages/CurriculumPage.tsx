import { Brain } from 'lucide-react';
import CurriculumVisualizer from '../components/CurriculumVisualizer';
import PageHeader from '../components/PageHeader';
import ProgressPanel from '../components/Progress/ProgressPanel';
import { useT } from '../i18n';

const CurriculumPage = () => {
  const { t } = useT();
  return (
    <div className="page">
      <PageHeader
        icon={Brain}
        title={t('curriculum.title')}
        description={t('curriculum.description')}
      />
      <ProgressPanel />
      <h2 className="card-title mb-3">{t('curriculum.mapTitle')}</h2>
      <CurriculumVisualizer />
    </div>
  );
};

export default CurriculumPage;
