import { GraduationCap } from 'lucide-react';
import CharacterProfile from '../components/CharacterSystem/CharacterProfile';
import PageHeader from '../components/PageHeader';
import { useT } from '../i18n';

const CharacterPage = () => {
  const { t } = useT();
  return (
    <div className="page">
      <PageHeader
        icon={GraduationCap}
        title={t('character.title')}
        description={t('character.description')}
      />
      <CharacterProfile />
    </div>
  );
};

export default CharacterPage;
