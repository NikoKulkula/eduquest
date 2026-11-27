import { Sparkles } from 'lucide-react';
import AIChat from '../components/AIAssistant/AIChat';
import PageHeader from '../components/PageHeader';

const AIAssistantPage = () => {
  return (
    <div className="page max-w-4xl">
      <PageHeader
        icon={Sparkles}
        title="AI assistant"
        description="Ask about your courses, study habits or career paths. Answers come from a model running on the EduQuest server."
      />
      <AIChat />
    </div>
  );
};

export default AIAssistantPage;
