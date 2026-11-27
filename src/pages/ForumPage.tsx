import { useForumStore } from '../components/Forum/Store';
import ForumCategory from '../components/Forum/ForumCategory';
import { ForumCategory as ForumCategoryType } from '../components/Forum/types';

const ForumPage = () => {
  const { categories } = useForumStore();

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-8 text-gray-800 dark:text-gray-100">
          Course Forums
        </h1>
        
        <div className="space-y-4">
          {categories.map((category: ForumCategoryType) => (
            <ForumCategory
              key={category.id}
              {...category}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ForumPage;