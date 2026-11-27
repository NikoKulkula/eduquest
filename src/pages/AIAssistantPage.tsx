import AIChat from '../components/AIAssistant/AIChat';

const AIAssistantPage = () => {
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-gray-800 dark:text-gray-100">
          AI Course Assistant
        </h1>
        <p className="text-gray-600 dark:text-gray-300 mb-8">
          Get personalized help with your courses, prerequisites, and learning path. Ask me anything about your educational journey!
        </p>
        <AIChat />
      </div>
    </div>
  );
};

export default AIAssistantPage;