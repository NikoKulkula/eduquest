import { GraduationCap } from 'lucide-react';
import CharacterProfile from '../components/CharacterSystem/CharacterProfile';
import PageHeader from '../components/PageHeader';

const CharacterPage = () => {
  return (
    <div className="page">
      <PageHeader
        icon={GraduationCap}
        title="Character"
        description="Your completed credits as experience, levels and skills."
      />
      <CharacterProfile />
    </div>
  );
};

export default CharacterPage;
