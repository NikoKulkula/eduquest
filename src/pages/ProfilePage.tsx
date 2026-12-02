import React, { useState, useEffect } from 'react';
import { User, Mail, Link as LinkIcon, LogOut, UserCog, GraduationCap, Loader2, ExternalLink } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import { auth } from '../services/api';
import PageHeader from '../components/PageHeader';
import CurriculumImport from '../components/CurriculumImport';
import { useT } from '../i18n';
import { apiErrorText } from '../i18n/apiErrors';

// Share links are .../koski/opinnot/<secret>; newer ones add a category first,
// e.g. .../koski/opinnot/aktiiviset-ja-paattyneet-opinnot/<secret>. The backend uses the last part.
const COURSE_LINK_REGEX = /^https:\/\/opintopolku\.fi\/koski\/opinnot\/(?:[\w-]+\/)?[\w-]+$/;

const ProfilePage = () => {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();
  const { t } = useT();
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
      setError(t('profile.invalidLink'));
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
      setError(t('profile.updated'));
    } catch (error) {
      setIsSuccess(false);
      setError(apiErrorText(error, 'errors.profileUpdateFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  const linked = Boolean(user?.courseLink);

  return (
    <div className="page max-w-3xl">
      <PageHeader
        icon={UserCog}
        title={t('profile.title')}
        description={t('profile.description')}
        actions={
          <button onClick={handleLogout} className="btn btn-danger">
            <LogOut className="h-4 w-4" /> {t('nav.logOut')}
          </button>
        }
      />

      <div className="card mb-6 flex flex-wrap items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 font-display text-xl font-bold text-white">
          {(user?.name ?? '?').charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold text-gray-900 dark:text-white">{user?.name}</p>
          <p className="truncate text-sm text-gray-500 dark:text-gray-400">{user?.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.classId && (
            <span className="chip bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
              <GraduationCap className="h-3.5 w-3.5" /> {user.classId}
            </span>
          )}
          <span className={`chip ${linked
            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
            : 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'}`}>
            <LinkIcon className="h-3.5 w-3.5" /> {linked ? t('profile.linked') : t('profile.notLinked')}
          </span>
        </div>
      </div>

      <div className="card">
        {error && (
          <div className={`${isSuccess ? 'alert-success' : 'alert-error'} mb-6`} role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="label">{t('profile.name')}</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  id="name"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="input pl-10"
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label htmlFor="email" className="label">{t('profile.email')}</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="email"
                  id="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  className="input pl-10"
                  disabled={isLoading}
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="courseLink" className="label">{t('profile.shareLink')}</label>
            <div className="relative">
              <LinkIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                id="courseLink"
                value={profile.courseLink}
                onChange={(e) => setProfile({ ...profile, courseLink: e.target.value })}
                className="input pl-10"
                placeholder="https://opintopolku.fi/koski/opinnot/..."
                disabled={isLoading}
              />
            </div>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              {t('profile.helpBefore')}{' '}
              <a href="https://opintopolku.fi/oma-opintopolku/" target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">
                Oma Opintopolku <ExternalLink className="h-3 w-3" />
              </a>{' '}
              {t('profile.helpAfter')}
            </p>
          </div>

          <div className="flex justify-end border-t border-gray-100 pt-6 dark:border-gray-800">
            <button type="submit" className="btn btn-primary" disabled={isLoading}>
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLoading ? t('common.saving') : t('profile.saveChanges')}
            </button>
          </div>
        </form>
      </div>

      {user?.classId && <CurriculumImport classId={user.classId} />}
    </div>
  );
};

export default ProfilePage;
