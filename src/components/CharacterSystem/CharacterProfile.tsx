import { motion } from 'framer-motion';
import { Shield, Code, Database, Network, Lock, GraduationCap, Calendar, School } from 'lucide-react';
import { useCharacterStore } from './characterStore';
import { useAuthStore } from '../../store/authStore';
import { useEffect, useState } from 'react';
import SkillTree from './SkillTree';
import LevelProgress from './LevelProgress';
import api from '../../services/api';

interface CompletedCourse {
  course_name: string;
  institution: string;
  credits: number;
  completion_date: string;
}

const CharacterProfile = () => {
  const { character, skills, gainExperience } = useCharacterStore();
  const { user } = useAuthStore();
  const [completedCourses, setCompletedCourses] = useState<CompletedCourse[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCompletedCourses = async () => {
      if (!user?.id) return;
      
      try {
        setLoading(true);
        const response = await api.get(`/users/${user.id}/completed-courses`);
        const courses: CompletedCourse[] = response.data;
        setCompletedCourses(courses);
        
        // Calculate total ECTS and update experience
        const totalEcts = courses.reduce((sum: number, course: CompletedCourse) => sum + course.credits, 0);
        gainExperience(totalEcts);
      } catch (error) {
        console.error('Failed to fetch completed courses:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCompletedCourses();
  }, [user?.id, gainExperience]);

  const totalEcts = completedCourses.reduce((sum: number, course: CompletedCourse) => sum + course.credits, 0);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <div className="flex items-center space-x-4 mb-6">
            <div className="relative">
              <div className="w-24 h-24 rounded-full bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center">
                <Shield className="w-12 h-12 text-indigo-600 dark:text-indigo-400" />
              </div>
              <motion.div
                className="absolute -bottom-1 -right-1 bg-green-500 dark:bg-green-600 rounded-full p-2"
                whileHover={{ scale: 1.1 }}
              >
                <span className="text-white font-bold">{character.level}</span>
              </motion.div>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{user?.name || character.name}</h2>
              <p className="text-gray-500 dark:text-gray-400">Level {character.level} {character.title}</p>
              <div className="mt-2 flex items-center text-sm text-gray-500 dark:text-gray-400">
                <GraduationCap className="w-4 h-4 mr-1" />
                <span>{totalEcts} ECTS Earned</span>
              </div>
            </div>
          </div>
          
          <LevelProgress
            currentXP={character.currentXP}
            requiredXP={character.requiredXP}
          />

          <div className="mt-6">
            <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-gray-100">Completed Courses</h3>
            <div className="space-y-4 max-h-96 overflow-y-auto pr-2">
              {loading ? (
                <div className="text-center text-gray-500 dark:text-gray-400">Loading courses...</div>
              ) : completedCourses.length > 0 ? (
                completedCourses.map((course, index) => (
                  <motion.div
                    key={index}
                    className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg"
                    whileHover={{ scale: 1.02 }}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900 dark:text-gray-100">{course.course_name}</h4>
                        <div className="mt-1 text-sm text-gray-500 dark:text-gray-400 space-y-1">
                          <div className="flex items-center">
                            <School className="w-4 h-4 mr-1" />
                            <span>{course.institution}</span>
                          </div>
                          <div className="flex items-center">
                            <GraduationCap className="w-4 h-4 mr-1" />
                            <span>{course.credits} ECTS</span>
                          </div>
                          <div className="flex items-center">
                            <Calendar className="w-4 h-4 mr-1" />
                            <span>{new Date(course.completion_date).toLocaleDateString()}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="text-center text-gray-500 dark:text-gray-400">
                  {user?.courseLink ? 
                    'No completed courses found.' :
                    'Add your Opintopolku link in profile settings to see your completed courses.'
                  }
                </div>
              )}
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-gray-100">Skill Trees</h3>
          <div className="space-y-6">
            <SkillTree
              skills={skills.programming}
              icon={<Code className="w-5 h-5" />}
              title="Programming"
              totalCredits={totalEcts}
            />
            <SkillTree
              skills={skills.databases}
              icon={<Database className="w-5 h-5" />}
              title="Databases"
              totalCredits={totalEcts}
            />
            <SkillTree
              skills={skills.networking}
              icon={<Network className="w-5 h-5" />}
              title="Networking"
              totalCredits={totalEcts}
            />
            <SkillTree
              skills={skills.security}
              icon={<Lock className="w-5 h-5" />}
              title="Security"
              totalCredits={totalEcts}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CharacterProfile;