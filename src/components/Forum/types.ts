export interface ForumCategory {
    id: string;
    title: string;
    description: string;
    topicsCount: number;
    postsCount: number;
    lastPost?: {
      title: string;
      author: string;
      date: string;
    };
  }
  
  export interface ForumStore {
    categories: ForumCategory[];
  }