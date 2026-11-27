import { Link } from 'react-router-dom';
import { GraduationCap, BookOpen, Brain, LineChart, Receipt, MessageSquare, ArrowRight } from 'lucide-react';
import Hero from '../components/Hero';
import FeatureCard from '../components/FeatureCard';
import { useAuthStore } from '../store/authStore';

const HomePage = () => {
  const { user, isAuthenticated } = useAuthStore();
  
  const features = [
    {
      icon: <GraduationCap className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />,
      title: "Curriculum Visualizer",
      description: "Interactive course prerequisite tree visualization",
      link: "/curriculum"
    },
    {
      icon: <Brain className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />,
      title: "RPG Character Progress",
      description: "Track your skills and achievements in a gamified way",
      link: "/character"
    },
    {
      icon: <BookOpen className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />,
      title: "AI Course Assistant",
      description: "Get personalized course recommendations and answers",
      link: "/ai-assistant"
    },
    {
      icon: <LineChart className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />,
      title: "Tech Stack Builder",
      description: "Generate your professional tech portfolio",
      link: "/character"
    },
    {
      icon: <Receipt className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />,
      title: "Budget Tracker",
      description: "Manage educational expenses with smart receipt scanning",
      link: "/budget"
    },
    {
      icon: <MessageSquare className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />,
      title: "Course Forums",
      description: "Anonymous course-specific discussions",
      link: "/forum"
    }
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      <div className="relative">
        {/* Hero Section with Background Image */}
        <div className="absolute inset-0 z-0">
          <img
            className="h-full w-full object-cover"
            src="https://upload.wikimedia.org/wikipedia/fi/e/e3/Kansanel%C3%A4kelaitoksen_logo.svg"
            alt="Students learning"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-gray-900/90 to-gray-900/50 dark:from-gray-900/95 dark:to-gray-900/75" />
        </div>

        {/* Content */}
        <div className="relative z-10">
          {isAuthenticated ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-32 pb-20">
              <div className="text-center sm:text-left">
                <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl md:text-6xl">
                  Welcome back, <span className="text-indigo-400">{user?.name}</span>!
                </h1>
                <p className="mt-6 max-w-lg mx-auto sm:mx-0 text-xl text-gray-300">
                  Continue your educational journey and level up your skills. What would you like to do today?
                </p>
                <div className="mt-8 flex flex-wrap gap-4 justify-center sm:justify-start">
                  <Link
                    to="/curriculum"
                    className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                  >
                    View Curriculum
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                  <Link
                    to="/character"
                    className="inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md text-indigo-600 bg-white hover:bg-gray-50"
                  >
                    Check Progress
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <Hero />
          )}
        </div>
      </div>

      {/* Features Section */}
      <main className="relative">
        <div className="max-w-7xl mx-auto px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-12 text-gray-800 dark:text-gray-100">
            {isAuthenticated ? 'Continue Your Journey' : 'Your Educational Journey, Reimagined'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <Link key={index} to={feature.link} className="transition-transform hover:scale-105">
                <FeatureCard {...feature} />
              </Link>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default HomePage;