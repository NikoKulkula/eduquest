import type { Messages } from './types';

export const en = {
  'assistant.title': 'AI assistant',
  'assistant.description':
    'Ask about your courses, study habits or career paths. Answers come from a model running on the EduQuest server.',
  'assistant.greeting':
    "Hello! I'm your EduQuest study assistant. I know your completed courses and upcoming calendar tasks, so I can help you plan your studies. What would you like to know?",
  'assistant.error': 'Sorry, something went wrong: {error}. Please try again in a moment.',
  'assistant.connectFailed': 'Failed to connect to AI service',
  'assistant.headerTitle': 'EduQuest assistant',
  'assistant.headerText': 'Local language model · your questions stay on the server',
  'assistant.thinking': 'Thinking',
  'assistant.tryAsking': 'Try asking',
  'assistant.q1': 'What courses should I take next?',
  'assistant.q2': 'What career paths align with my completed courses?',
  'assistant.q3': 'What skills am I missing for becoming a full-stack developer?',
  'assistant.q4': 'Which advanced courses am I qualified to take?',
  'assistant.placeholder': 'Ask about courses, studying or careers…',
  'assistant.message': 'Message',
  'assistant.send': 'Send',
  'assistant.open': 'Open the AI assistant',
  'assistant.close': 'Close the AI assistant',
  'assistant.added': 'Added to your calendar',
  'assistant.notAdded': 'Not added',
  'assistant.saveFailed': 'Could not save the entry. Try again.',
  'assistant.addToCalendar': 'Add to calendar',
} as const;

export const fi: Messages<typeof en> = {
  'assistant.title': 'Tekoälyavustaja',
  'assistant.description':
    'Kysy kursseistasi, opiskelutavoista tai urapoluista. Vastaukset tulevat EduQuestin palvelimella toimivalta mallilta.',
  'assistant.greeting':
    'Hei! Olen EduQuestin opiskeluavustaja. Tunnen suorittamasi kurssit ja tulevat kalenterimerkintäsi, joten voin auttaa opintojesi suunnittelussa. Mitä haluaisit tietää?',
  'assistant.error': 'Valitettavasti jokin meni vikaan: {error}. Yritä hetken päästä uudelleen.',
  'assistant.connectFailed': 'Tekoälypalveluun ei saatu yhteyttä',
  'assistant.headerTitle': 'EduQuest-avustaja',
  'assistant.headerText': 'Paikallinen kielimalli · kysymyksesi pysyvät palvelimella',
  'assistant.thinking': 'Miettii',
  'assistant.tryAsking': 'Kokeile kysyä',
  'assistant.q1': 'Mitä kursseja minun kannattaisi ottaa seuraavaksi?',
  'assistant.q2': 'Mitkä urapolut sopivat suorittamiini kursseihin?',
  'assistant.q3': 'Mitä taitoja minulta puuttuu full stack -kehittäjäksi?',
  'assistant.q4': 'Mille edistyneille kursseille minulla on valmiudet?',
  'assistant.placeholder': 'Kysy kursseista, opiskelusta tai urasta…',
  'assistant.message': 'Viesti',
  'assistant.send': 'Lähetä',
  'assistant.open': 'Avaa tekoälyavustaja',
  'assistant.close': 'Sulje tekoälyavustaja',
  'assistant.added': 'Lisätty kalenteriisi',
  'assistant.notAdded': 'Ei lisätty',
  'assistant.saveFailed': 'Merkintää ei voitu tallentaa. Yritä uudelleen.',
  'assistant.addToCalendar': 'Lisää kalenteriin',
};
