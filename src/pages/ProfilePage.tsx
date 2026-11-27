import React, { useState, useEffect } from 'react';
import { User, Mail, Link as LinkIcon, LogOut } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { auth } from '../services/api';

// Share links are .../koski/opinnot/<secret>; newer ones add a category first,
// e.g. .../koski/opinnot/aktiiviset-ja-paattyneet-opinnot/<secret>. The backend uses the last part.
const COURSE_LINK_REGEX = /^https:\/\/opintopolku\.fi\/koski\/opinnot\/(?:[\w-]+\/)?[\w-]+$/;

const ProfilePage = () => {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({
    name: '',
    email: '',
    courseLink: ''
  });
  const [error, setError] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name,
        email: user.email,
        courseLink: user.courseLink || ''
      });
    }
  }, [user]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const validateCourseLink = (link: string) => {
    if (!link) return true; // Empty link is valid
    return COURSE_LINK_REGEX.test(link);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSuccess(false);
    setIsLoading(true);

    // Pasted links often carry a trailing slash or spaces
    const courseLink = profile.courseLink.trim().replace(/\/+$/, '');

    if (!validateCourseLink(courseLink)) {
      setError('Please enter a valid Opintopolku URL (https://opintopolku.fi/koski/opinnot/...)');
      setIsLoading(false);
      return;
    }

    try {
      if (!user?.id) throw new Error('User not found');
      
      const updatedUser = await auth.updateProfile(user.id, {
        name: profile.name,
        email: profile.email,
        courseLink: courseLink || undefined
      });

      // Preserve the classId from the current user state
      updateUser({
        ...updatedUser,
        classId: user.classId
      });
      
      setIsSuccess(true);
      setError('Profile updated successfully!');
    } catch (error) {
      setIsSuccess(false);
      setError(error instanceof Error ? error.message : 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-2xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-100">
            Profile Settings
          </h1>
          <button
            onClick={handleLogout}
            className="flex items-center px-4 py-2 text-sm font-medium text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </button>
        </div>
        
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
          {error && (
            <div className={`mb-4 p-4 text-sm rounded-lg ${
              isSuccess
                ? 'text-green-700 bg-green-100 dark:bg-green-200 dark:text-green-800'
                : 'text-red-700 bg-red-100 dark:bg-red-200 dark:text-red-800'
            }`} role="alert">
              {error}
            </div>
          )}
          
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Name
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="text"
                  id="name"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="pl-10 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Email
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="email"
                  id="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  className="pl-10 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label htmlFor="courseLink" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Opintopolku Course Link
              </label>
              <div className="mt-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <LinkIcon className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="text"
                  id="courseLink"
                  value={profile.courseLink}
                  onChange={(e) => setProfile({ ...profile, courseLink: e.target.value })}
                  className="pl-10 block w-full rounded-md border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                  placeholder="https://opintopolku.fi/koski/opinnot/..."
                  disabled={isLoading}
                />
              </div>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Enter your Opintopolku URL to fetch your completed courses
              </p>
            </div>

            <div>
              <button
                type="submit"
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
                disabled={isLoading}
              >
                {isLoading ? 'Updating...' : 'Update Profile'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;