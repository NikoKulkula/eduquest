import { create } from 'zustand';
import { ForumStore } from './types';

export const useForumStore = create<ForumStore>(() => ({
  categories: [
    {
      id: 'general',
      title: 'General Discussion',
      description: 'General discussions about courses, learning, and education',
      topicsCount: 15,
      postsCount: 45,
      lastPost: {
        title: 'Best way to start learning React',
        author: 'John Doe',
        date: '2 hours ago',
      },
    },
    {
      id: 'programming',
      title: 'Programming & Development',
      description: 'Discussions about programming languages, frameworks, and development practices',
      topicsCount: 25,
      postsCount: 89,
      lastPost: {
        title: 'TypeScript vs JavaScript',
        author: 'Jane Smith',
        date: '1 hour ago',
      },
    },
    {
      id: 'career',
      title: 'Career Development',
      description: 'Career advice, job hunting tips, and professional development',
      topicsCount: 10,
      postsCount: 32,
      lastPost: {
        title: 'How to prepare for tech interviews',
        author: 'Mike Johnson',
        date: '3 hours ago',
      },
    },
  ],
}));