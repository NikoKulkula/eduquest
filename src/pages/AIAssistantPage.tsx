import { Sparkles } from 'lucide-react';
import AIChat from '../components/AIAssistant/AIChat';
import PageHeader from '../components/PageHeader';
import { useT } from '../i18n';

const AIAssistantPage = () => {
  const { t } = useT();
  return (
    <div className="page max-w-4xl">
      <PageHeader
        icon={Sparkles}
        title={t('assistant.title')}
        description={t('assistant.description')}
      />
      <AIChat />
    </div>
  );
};

export default AIAssistantPage;
