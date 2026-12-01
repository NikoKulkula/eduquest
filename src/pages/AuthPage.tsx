import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Mail, Lock, User, ArrowLeft, GraduationCap, Loader2, Trophy, CalendarCheck, Sparkles } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { auth, classes, ClassOption } from '../services/api';
import { Logo } from '../components/NavigationBar';
import { MessageKey, useT } from '../i18n';
import { apiErrorText } from '../i18n/apiErrors';

const PASSWORD_MIN_LENGTH = 8;

const perks: { icon: React.ElementType; text: MessageKey }[] = [
  { icon: Trophy, text: 'auth.perk.xp' },
  { icon: CalendarCheck, text: 'auth.perk.calendar' },
  { icon: Sparkles, text: 'auth.perk.ai' },
];

interface FieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  icon: React.ElementType;
  hint?: string;
}

const Field: React.FC<FieldProps> = ({ id, label, icon: Icon, hint, className = '', children, ...props }) => (
  <div>
    <label htmlFor={id} className="label">{label}</label>
    <div className="relative">
      <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
      <input id={id} name={id} className={`input py-2.5 pl-10 ${className}`} {...props} />
      {children}
    </div>
    {hint && <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
  </div>
);

const AuthPage = () => {
  const [searchParams] = useSearchParams();
  const { t } = useT();
  const [isLogin, setIsLogin] = useState(searchParams.get('mode') === 'login');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    classId: ''
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [classOptions, setClassOptions] = useState<ClassOption[]>([]);

  // Known classes are only suggestions: any class ID is accepted, its courses can be added later
  useEffect(() => {
    if (isLogin || classOptions.length > 0) return;
    classes
      .getAll()
      .then(setClassOptions)
      .catch(() => setClassOptions([]));
  }, [isLogin, classOptions.length]);
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  // Checked once on arrival: a redirect that reacted to login() would override the navigate below
  const [alreadyLoggedIn] = useState(() => useAuthStore.getState().isAuthenticated);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      if (isLogin) {
        const { user, token } = await auth.login(formData.email, formData.password);
        login(user, token);
      } else {
        const { user, token } = await auth.register(formData);
        login(user, token);
      }
      // A new account goes to the profile to add the Koski link; logging in lands on the home page
      navigate(isLogin ? '/' : '/profile');
    } catch (error) {
      setError(apiErrorText(error, 'auth.failed'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  if (alreadyLoggedIn) return <Navigate to="/" replace />;

  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-7xl items-center gap-12 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:px-8">
      {/* Brand panel, large screens only */}
      <div className="relative hidden min-h-[30rem] gap-12 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-10 text-white shadow-lift lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-grid opacity-20 [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden="true" />
        <div className="absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-amber-300/30 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <p className="text-sm font-medium text-indigo-100">EduQuest</p>
          <h2 className="mt-3 text-4xl font-extrabold leading-tight">
            {t('auth.brandTitle1')}<br />{t('auth.brandTitle2')}
          </h2>
        </div>
        <ul className="relative space-y-4">
          {perks.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-indigo-50">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/25">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              {t(text)}
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-auto w-full max-w-md">
        <button onClick={() => navigate('/')} className="btn btn-ghost -ml-3 mb-6">
          <ArrowLeft className="h-4 w-4" /> {t('auth.back')}
        </button>

        <div className="mb-8">
          <div className="mb-6 lg:hidden"><Logo /></div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {isLogin ? t('auth.welcomeBack') : t('auth.createTitle')}
          </h1>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            {isLogin ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
            <button
              onClick={() => { setIsLogin(!isLogin); setError(''); }}
              className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              {isLogin ? t('auth.signUp') : t('auth.signIn')}
            </button>
          </p>
        </div>

        {error && <div className="alert-error mb-6" role="alert">{error}</div>}

        <motion.form
          key={isLogin ? 'login' : 'register'}
          className="space-y-5"
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {!isLogin && (
            <>
              <Field id="name" label={t('auth.fullName')} icon={User} type="text" required autoComplete="name"
                value={formData.name} onChange={handleChange} placeholder="Aino Virtanen" />
              <Field id="classId" label={t('auth.classId')} icon={GraduationCap} type="text" required
                list="class-suggestions" pattern="[A-Za-z0-9\-]{2,20}"
                title={t('auth.classIdTitle')}
                value={formData.classId} onChange={handleChange} placeholder="TTV22SAI" className="uppercase"
                hint={t('auth.classIdHint')}>
                <datalist id="class-suggestions">
                  {classOptions.map((c) => (
                    <option key={c.class_id} value={c.class_id}>
                      {c.start_date}
                    </option>
                  ))}
                </datalist>
              </Field>
            </>
          )}

          <Field id="email" label={t('auth.email')} icon={Mail} type="email" autoComplete="email" required
            value={formData.email} onChange={handleChange} placeholder={t('auth.emailPlaceholder')} />

          <Field id="password" label={t('auth.password')} icon={Lock} type="password" required
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            minLength={isLogin ? undefined : PASSWORD_MIN_LENGTH}
            value={formData.password} onChange={handleChange}
            placeholder={isLogin ? '••••••••' : t('auth.passwordPlaceholder', { n: PASSWORD_MIN_LENGTH })} />

          <button type="submit" disabled={submitting} className="btn btn-primary w-full py-3 text-base">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isLogin ? t('auth.signIn') : t('auth.createAccount')}
          </button>
        </motion.form>
      </div>
    </div>
  );
};

export default AuthPage;
