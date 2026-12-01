import type { Messages } from './types';

export const en = {
  'profile.title': 'Profile',
  'profile.description': 'Your account details and the link to your study records.',
  'profile.invalidLink': 'Please enter a valid Opintopolku URL (https://opintopolku.fi/koski/opinnot/...)',
  'profile.updated': 'Profile updated successfully!',
  'profile.linked': 'Records linked',
  'profile.notLinked': 'Records not linked',
  'profile.name': 'Name',
  'profile.email': 'Email',
  'profile.shareLink': 'Opintopolku share link',
  'profile.helpBefore': 'Create a share link in',
  'profile.helpAfter': 'and paste it here. Your completed courses then earn XP on the Character page.',
  'profile.saveChanges': 'Save changes',
} as const;

export const fi: Messages<typeof en> = {
  'profile.title': 'Profiili',
  'profile.description': 'Tilisi tiedot ja linkki opintosuorituksiisi.',
  'profile.invalidLink': 'Anna kelvollinen Opintopolun osoite (https://opintopolku.fi/koski/opinnot/...)',
  'profile.updated': 'Profiili päivitetty!',
  'profile.linked': 'Suoritukset yhdistetty',
  'profile.notLinked': 'Suorituksia ei yhdistetty',
  'profile.name': 'Nimi',
  'profile.email': 'Sähköposti',
  'profile.shareLink': 'Opintopolun jakolinkki',
  'profile.helpBefore': 'Luo jakolinkki',
  'profile.helpAfter': '-palvelussa ja liitä se tähän. Suoritetut kurssisi kerryttävät sitten XP:tä Hahmo-sivulla.',
  'profile.saveChanges': 'Tallenna muutokset',
};
