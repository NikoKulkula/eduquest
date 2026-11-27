import CharacterProfile from '../components/CharacterSystem/CharacterProfile';

const CharacterPage = () => {
  return (
    <div className="container mx-auto px-4 py-12">
      <h1 className="text-3xl font-bold mb-8 text-gray-800 dark:text-gray-100">
        Your Character Progress
      </h1>
      <CharacterProfile />
    </div>
  );
};

export default CharacterPage;